/**
 * Main-thread client for the image Web Worker.
 *
 * Owns the lazily-created singleton worker, request/response matching,
 * and capability detection. Any failure here (worker construction,
 * worker error event, per-request failure) rejects the pending promise
 * so the caller in image.ts can fall back to the main-thread
 * implementation for that request; a broken worker is never retried.
 */
import type { RenderOptions } from './cropMath';
import type { EncodeResult } from './encodeRange';
import {
  buildImageWorkerRequest,
  currentWorkerCapabilityEnv,
  workerSupportFromEnv,
  type ImageWorkerResponse,
} from './imageWorkerProtocol';

export interface WorkerProcessResult extends EncodeResult {
  width: number;
  height: number;
}

let worker: Worker | null = null;
let workerBroken = false;
let nextRequestId = 1;

interface PendingRequest {
  resolve: (result: WorkerProcessResult) => void;
  reject: (err: Error) => void;
}

const pending = new Map<number, PendingRequest>();

/** True when the worker path can be attempted in this browser. */
export function isWorkerProcessingSupported(): boolean {
  if (workerBroken) return false;
  return workerSupportFromEnv(currentWorkerCapabilityEnv());
}

function failAllPending(err: Error): void {
  for (const entry of pending.values()) entry.reject(err);
  pending.clear();
}

function getWorker(): Worker {
  if (worker) return worker;
  const created = new Worker(new URL('./imageWorker.ts', import.meta.url), { type: 'module' });
  created.onmessage = (event: MessageEvent<ImageWorkerResponse>) => {
    const res = event.data;
    const entry = pending.get(res.id);
    if (!entry) return;
    pending.delete(res.id);
    if (res.ok) {
      entry.resolve({
        blob: res.blob,
        quality: res.quality,
        withinRange: res.withinRange,
        note: res.note,
        width: res.width,
        height: res.height,
      });
    } else {
      entry.reject(new Error(res.error));
    }
  };
  created.onerror = () => {
    // A worker-level error (load failure, uncaught exception) breaks the
    // worker for the rest of the session: pending callers fall back to
    // the main thread, and later calls skip the worker entirely.
    workerBroken = true;
    worker = null;
    failAllPending(new Error('The image worker failed.'));
  };
  worker = created;
  return created;
}

/**
 * Render + encode `img` in the worker. The source image is snapshotted
 * into an ImageBitmap and transferred (zero-copy); the original
 * HTMLImageElement is untouched, so a rejection leaves the caller free
 * to run the main-thread path on it.
 */
export async function processImageInWorker(
  img: HTMLImageElement,
  render: RenderOptions,
  format: 'JPEG' | 'PNG',
  minBytes: number | null,
  maxBytes: number | null,
): Promise<WorkerProcessResult> {
  const bitmap = await createImageBitmap(img);
  const id = nextRequestId++;
  const request = buildImageWorkerRequest(
    id,
    bitmap,
    img.naturalWidth,
    img.naturalHeight,
    render,
    format,
    minBytes,
    maxBytes,
  );
  const target = getWorker();
  return new Promise<WorkerProcessResult>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    try {
      target.postMessage(request, [bitmap]);
    } catch (err) {
      pending.delete(id);
      reject(err instanceof Error ? err : new Error('Could not post work to the image worker.'));
    }
  });
}

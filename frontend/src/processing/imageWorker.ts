/**
 * Image processing Web Worker (blueprint §6/§11: move CPU-intensive
 * work off the main thread).
 *
 * Receives an ImageBitmap (transferred, zero-copy) plus the render
 * parameters and target spec, renders the crop on an OffscreenCanvas
 * using the same shared crop math / painter / byte-range encoder as the
 * main-thread path, and posts back the encoded Blob with its exact
 * dimensions and byte size.
 *
 * This file is bundled by Vite as a separate worker chunk via
 * `new Worker(new URL('./imageWorker.ts', import.meta.url), { type: 'module' })`
 * in workerClient.ts. It must not import anything that touches the DOM
 * window/document — only the shared pure modules.
 */
import { computeRenderPlan } from './cropMath';
import { paintCropped } from './renderCore';
import { encodeToRangeWith } from './encodeRange';
import type { ImageWorkerRequest, ImageWorkerResponse } from './imageWorkerProtocol';

interface WorkerScope {
  onmessage: ((event: MessageEvent<ImageWorkerRequest>) => void) | null;
  postMessage(message: ImageWorkerResponse): void;
}

const workerSelf = self as unknown as WorkerScope;

workerSelf.onmessage = (event: MessageEvent<ImageWorkerRequest>) => {
  const req = event.data;
  void (async () => {
    try {
      const { bitmap, sourceWidth, sourceHeight, render, format, minBytes, maxBytes } = req;
      const plan = computeRenderPlan(sourceWidth, sourceHeight, render);

      const canvas = new OffscreenCanvas(plan.outW, plan.outH);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('OffscreenCanvas 2D context is not available in this browser.');

      paintCropped(ctx, bitmap, sourceWidth, sourceHeight, render);
      // The bitmap has been drawn; release its memory promptly.
      bitmap.close();

      const encoded = await encodeToRangeWith(
        (type, quality) => canvas.convertToBlob({ type, quality }),
        format,
        minBytes,
        maxBytes,
      );

      workerSelf.postMessage({
        id: req.id,
        ok: true,
        blob: encoded.blob,
        width: plan.outW,
        height: plan.outH,
        byteSize: encoded.blob.size,
        quality: encoded.quality,
        withinRange: encoded.withinRange,
        note: encoded.note,
      });
    } catch (err) {
      workerSelf.postMessage({
        id: req.id,
        ok: false,
        error: err instanceof Error ? err.message : 'Worker image processing failed.',
      });
    }
  })();
};

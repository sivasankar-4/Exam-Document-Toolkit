import { executePdfJob, type JobMessage, type JobResult, type PdfJob } from './pdfJob';
import { workerStopped, workerUnavailable } from './pageExports';

// One worker per export lets Cancel stop even synchronous pdf-lib encoding.
// Page exports must remain cancellable even while copying shared PDF resources.
export async function runPdfJob(job: PdfJob, signal: AbortSignal, progress: (text: string) => void): Promise<JobResult> {
  signal.throwIfAborted();
  const workerOnly = job.kind === 'organize' || job.kind === 'splitZip' || job.kind === 'a4';
  let worker: Worker;
  try {
    worker = new Worker(new URL('./pdfJob.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    if (workerOnly) throw new Error(workerUnavailable);
    return executePdfJob(job, progress, signal);
  }
  let abort: () => void = () => {};
  let startup: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<JobResult>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      // An uncached worker module may fail asynchronously on the first offline
      // export. Fail once with a retry path, never restart heavy work on the UI.
      let started = false;
      if (workerOnly) startup = setTimeout(() => reject(new Error(workerUnavailable)), 20_000);
      worker.onerror = () => reject(new Error(!workerOnly ? 'PDF worker failed' : started ? workerStopped : workerUnavailable));
      worker.onmessageerror = () => reject(new Error(workerOnly ? workerStopped : 'PDF worker failed'));
      worker.onmessage = ({ data }: MessageEvent<JobMessage>) => {
        if (signal.aborted) return;
        started = true;
        clearTimeout(startup);
        if ('progress' in data) progress(data.progress);
        else if ('error' in data) reject(new Error(data.error));
        else resolve(data.result);
      };
      worker.postMessage(job);
    });
  } finally {
    clearTimeout(startup);
    signal.removeEventListener('abort', abort);
    worker.terminate();
  }
}

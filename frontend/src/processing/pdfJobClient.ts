import { executePdfJob, type JobMessage, type JobResult, type PdfJob } from './pdfJob';

// One worker per export lets Cancel stop even synchronous pdf-lib encoding.
// On browsers without workers the local path checks cancellation between steps.
export async function runPdfJob(job: PdfJob, signal: AbortSignal, progress: (text: string) => void): Promise<JobResult> {
  signal.throwIfAborted();
  if (typeof Worker === 'undefined') return executePdfJob(job, progress, signal);
  let worker: Worker;
  try {
    worker = new Worker(new URL('./pdfJob.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return executePdfJob(job, progress, signal);
  }
  let abort: () => void = () => {};
  try {
    return await new Promise<JobResult>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      worker.onerror = worker.onmessageerror = () => reject(new Error('PDF worker failed'));
      worker.onmessage = ({ data }: MessageEvent<JobMessage>) => {
        if (signal.aborted) return;
        if ('progress' in data) progress(data.progress);
        else if ('error' in data) reject(new Error(data.error));
        else resolve(data.result);
      };
      worker.postMessage(job);
    });
  } finally {
    signal.removeEventListener('abort', abort);
    worker.terminate();
  }
}

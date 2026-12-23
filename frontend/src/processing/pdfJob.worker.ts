import { executePdfJob, type PdfJob, type JobMessage } from './pdfJob';

const send = (message: JobMessage) => self.postMessage(message);
self.onmessage = async (event: MessageEvent<PdfJob>) => {
  try {
    const result = await executePdfJob(event.data, progress => send({ progress }));
    send({ result });
  } catch (error) {
    send({ error: error instanceof Error ? error.message : 'PDF processing failed' });
  }
};

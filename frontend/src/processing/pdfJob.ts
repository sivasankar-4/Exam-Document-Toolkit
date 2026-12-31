import { bestEffortCompress, extractPages, imagesToPdf, inspectPdf, mergePdfs, parsePageRange, rotatePages } from './pdf';
import type { Turns } from './imagePage';
import { compressScans, type ScanPair } from './scanCompression';
import { exportPages, type PageExportJob } from './pageExports';
import { resizeToA4 } from './a4';

export type PdfJob =
  | PageExportJob
  | { kind: 'a4'; file: File }
  | { kind: 'scan'; file: File; quality: number }
  | { kind: 'images'; files: Blob[]; turns: Turns[] }
  | { kind: 'merge'; files: File[] }
  | { kind: 'split'; file: File; range: string }
  | { kind: 'rotate'; file: File; angle: 90 | 180 | 270 }
  | { kind: 'compress'; file: File };

export type JobResult = { blob: Blob; pages: number; note?: string; scans?: ScanPair[] };
export type JobMessage = { progress: string } | { error: string } | { result: JobResult };

export async function executePdfJob(job: PdfJob, update: (text: string) => void, signal?: AbortSignal): Promise<JobResult> {
  function progress(text: string) {
    signal?.throwIfAborted();
    update(text);
  }
  let blob: Blob;
  let note: string | undefined;
  switch (job.kind) {
    case 'organize':
    case 'splitZip':
      return exportPages(job, progress);
    case 'a4': {
      progress('Checking the original PDF.');
      let pages = 0;
      const bytes = await resizeToA4(job.file, (done, total) => {
        pages = total;
        progress(`Fitting page ${done} of ${total} to A4.`);
      });
      return { blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }), pages };
    }
    case 'scan':
      return compressScans(job.file, job.quality, progress);
    case 'images':
      blob = await imagesToPdf(job.files, undefined, job.turns, progress);
      break;
    case 'merge':
      blob = await mergePdfs(job.files, progress);
      break;
    case 'split': {
      progress('Reading the page range…');
      const info = await inspectPdf(job.file);
      const indices = parsePageRange(job.range, info.pageCount);
      progress(`Extracting ${indices.length} pages…`);
      blob = await extractPages(job.file, indices);
      break;
    }
    case 'rotate':
      progress('Rotating pages…');
      blob = await rotatePages(job.file, job.angle);
      break;
    case 'compress':
      progress('Rewriting the PDF and comparing sizes…');
      ({ blob, note } = await bestEffortCompress(job.file));
      if (blob.size >= job.file.size) return { blob, pages: 0, note };
      break;
  }
  progress('Checking the finished PDF…');
  const { pageCount } = await inspectPdf(blob);
  return { blob, pages: pageCount, note };
}

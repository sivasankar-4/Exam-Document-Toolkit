import type { DocumentRule } from './api';
import { rangeFor, validateDocument, type MachineResults } from './policy';
import { DEFAULT_TRANSFORM, loadImage, processImage } from '../processing/image';

// Use only the signed-off machine rules. Preferred sizes never block a file.
export function correctionPlan(rule: DocumentRule, file: File, result?: MachineResults) {
  if (result?.file !== file || result.rule !== rule || result.integrity !== 'PASS') return null;
  const required = rule.checks.filter(c => c.kind === 'MACHINE' && c.enforcement === 'MANDATORY');
  const failed = required.filter(c => result.checks[c.checkKey] === 'NEEDS_CHANGES');
  if (!failed.length || required.some(c => result.checks[c.checkKey] === 'CHECK_OFFICIAL_INSTRUCTIONS')) return null;
  const formats = required.find(c => c.field === 'FORMAT')?.value;
  if (!Array.isArray(formats)) return null;
  const size = required.find(c => c.field === 'FILE_BYTES');
  const bounds = size && rangeFor(size);
  if (size && !bounds) return null;
  const min = bounds ? Number(bounds.low) : null;
  const max = bounds ? Number(bounds.high) : null;
  if (result.mime === 'application/pdf') {
    if (!formats.includes(result.mime) || !max || file.size <= max || failed.some(c => c !== size)) return null;
    return { format: 'PDF' as const, min, max };
  }
  if (result.mime !== 'image/png' && result.mime !== 'image/jpeg') return null;
  if (failed.some(c => !['FORMAT', 'FILE_BYTES'].includes(c.field))) return null;
  const format = formats.includes('image/jpeg') ? 'JPEG' as const
    : formats.includes('image/png') ? 'PNG' as const : null;
  return format && { format, min, max };
}

type Plan = NonNullable<ReturnType<typeof correctionPlan>>;

export class CorrectionLimitError extends Error {}

export async function prepareCorrection(rule: DocumentRule, file: File, plan: Plan,
  signal: AbortSignal, progress: (message: string) => void) {
  let blob: Blob;
  if (plan.format === 'PDF') {
    const { runPdfJob } = await import('../processing/pdfJobClient');
    ({ blob } = await runPdfJob({ kind: 'compress', file }, signal, progress));
  } else {
    const image = await loadImage(file);
    signal.throwIfAborted();
    const width = image.naturalWidth, height = image.naturalHeight;
    if (!width || !height || width * height > 32_000_000) {
      throw new CorrectionLimitError('Choose a smaller image of up to 32 megapixels.');
    }
    // Keep the entire image. Never guess a crop, pad the file or invent dimensions.
    ({ blob } = await processImage(image, {
      targetWidth: width, targetHeight: height, cropAspect: width / height,
      transform: DEFAULT_TRANSFORM, brightness: 0, contrast: 0, flattenWhite: plan.format === 'JPEG',
    }, plan.format, plan.min, plan.max));
  }
  signal.throwIfAborted();
  progress('Checking the new copy against this checklist…');
  const ext = plan.format === 'JPEG' ? 'jpg' : plan.format.toLowerCase();
  const copy = new File([blob], rule.documentKey + '-corrected.' + ext, { type: blob.type });
  const checked = await validateDocument(rule, copy);
  signal.throwIfAborted();
  const passed = checked.integrity === 'PASS' && rule.checks.every(c =>
    c.kind !== 'MACHINE' || c.enforcement !== 'MANDATORY' || checked.checks[c.checkKey] === 'PASS');
  return { copy, checked, passed };
}

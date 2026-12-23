import type { DocumentSpec } from '../types';
// pdf-lib is intentionally NOT imported statically: it is loaded with a
// dynamic import only when a PDF actually needs validating, so it stays out
// of the main bundle (Phase 7 code-splitting).

/**
 * Universal validation engine (blueprint §3H).
 *
 * Every prepared output passes through here. Results are per-check
 * PASS / REVIEW / FAIL:
 *  - PASS   — the requirement was verified automatically.
 *  - REVIEW — a human must confirm (e.g. background rules, visual quality).
 *  - FAIL   — an explicit technical requirement was not satisfied.
 * The overall result is FAIL if any mandatory check fails, REVIEW if any
 * check needs review, otherwise PASS. A green/PASS state is never produced
 * when a mandatory technical requirement has failed, and nothing here claims
 * guaranteed acceptance by an examination authority.
 */

export type CheckStatus = 'PASS' | 'REVIEW' | 'FAIL';

export interface ValidationCheck {
  name: string;
  status: CheckStatus;
  detail: string;
  mandatory: boolean;
  /** What the specification requires, in plain English (UI spec §13). */
  requirement: string;
  /** What was actually measured in the file. */
  actual: string;
  /** The expected value or condition. */
  expected: string;
  /** Suggested corrective action in plain English; "No action needed." on PASS. */
  action: string;
}

export interface ValidationReport {
  overall: CheckStatus;
  checks: ValidationCheck[];
  detectedFormat: string | null;
  sizeBytes: number;
  widthPx: number | null;
  heightPx: number | null;
  pdfPageCount: number | null;
}

export type DetectedFormat = 'JPEG' | 'PNG' | 'PDF' | 'UNKNOWN';

/** Detect the real format from magic bytes — never trust the file name or MIME type. */
export function detectFormat(bytes: Uint8Array): DetectedFormat {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return 'PNG';
  }
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return 'PDF';
  }
  return 'UNKNOWN';
}

const MIME_BY_FORMAT: Record<string, string[]> = {
  JPEG: ['image/jpeg'],
  PNG: ['image/png'],
  PDF: ['application/pdf'],
};

function parseAspectRatio(text: string): { w: number; h: number } | null {
  const match = text.trim().match(/^(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)$/i);
  if (!match) return null;
  const w = Number(match[1]);
  const h = Number(match[2]);
  if (!w || !h) return null;
  return { w, h };
}

async function imageDimensions(bytes: Uint8Array): Promise<{ w: number; h: number } | null> {
  try {
    const blob = new Blob([bytes.buffer as ArrayBuffer]);
    const bitmap = await createImageBitmap(blob);
    const dims = { w: bitmap.width, h: bitmap.height };
    bitmap.close();
    return dims;
  } catch {
    return null;
  }
}

type RawCheck = Omit<ValidationCheck, 'requirement' | 'actual' | 'expected' | 'action'>;

interface GuidanceContext {
  spec: DocumentSpec | null;
  sizeBytes: number;
  detected: DetectedFormat;
  widthPx: number | null;
  heightPx: number | null;
  pdfPageCount: number | null;
}

/**
 * Plain-English guidance for a check (UI spec §9 + §13): what the
 * requirement is, what was actually measured, what was expected, and what
 * the user can do about it. Every message answers: what happened, what was
 * expected, what to do now.
 */
function guidanceFor(
  check: RawCheck,
  ctx: GuidanceContext,
): Pick<ValidationCheck, 'requirement' | 'actual' | 'expected' | 'action'> {
  const ok = check.status === 'PASS';
  const done = 'No action needed.';
  const sizeText = `${ctx.sizeBytes} bytes`;
  switch (check.name) {
    case 'File format':
      return {
        requirement: 'The file must be a JPEG, PNG or PDF with a recognisable file signature.',
        actual: check.detail,
        expected: 'A JPEG, PNG or PDF signature.',
        action: ok ? done : 'Save or export the document again as a JPEG, PNG or PDF file, then try once more. Do not just rename the file — the contents must really be that format.',
      };
    case 'Required format':
      return {
        requirement: `The specification requires the output format ${ctx.spec?.outputFormat ?? ''}.`.trim(),
        actual: `The file is ${ctx.detected}.`,
        expected: `${ctx.spec?.outputFormat ?? 'The required format'}.`,
        action: ok ? done : `Prepare the file again and choose ${ctx.spec?.outputFormat ?? 'the required format'} as the output format.`,
      };
    case 'Accepted formats':
      return {
        requirement: `The specification lists these accepted formats: ${(ctx.spec?.acceptedInputFormats ?? []).join(', ')}.`,
        actual: `The file is ${ctx.detected}.`,
        expected: 'One of the accepted formats, or the required output format.',
        action: 'Check the notification again. If you prepared this file with the tool for this document, re-prepare it and it will use the required output format.',
      };
    case 'MIME type consistency':
      return {
        requirement: 'The file type reported by the browser must match the real file contents.',
        actual: check.detail,
        expected: 'The declared type and the file signature agree.',
        action: ok ? done : 'The file may have been renamed to a different type. Prepare it again with the tool instead of renaming it.',
      };
    case 'Minimum file size':
      return {
        requirement: `The file must be at least ${ctx.spec?.minSizeBytes ?? ''} bytes.`,
        actual: `Your file is ${sizeText}.`,
        expected: `At least ${ctx.spec?.minSizeBytes ?? ''} bytes.`,
        action: ok ? done : ctx.detected === 'PDF'
          ? 'Your PDF is smaller than the minimum. Check the limit and try the original PDF.'
          : 'Your file is smaller than the allowed minimum. Compression is automatic. Try a clearer original or increase the pixel dimensions if your exam allows it.',
      };
    case 'Maximum file size':
      return {
        requirement: `The file must be no larger than ${ctx.spec?.maxSizeBytes ?? ''} bytes.`,
        actual: `Your file is ${sizeText}.`,
        expected: `No more than ${ctx.spec?.maxSizeBytes ?? ''} bytes.`,
        action: ok ? done : ctx.detected === 'PDF'
          ? 'Your PDF exceeds the size limit. Compression is best effort and the result may still be too large. Use Check a PDF to recheck the compressed file against the same limit.'
          : 'Your file is larger than the allowed size. Try a smaller original or reduce the pixel dimensions if your exam allows it.',
      };
    case 'File size':
      return {
        requirement: 'The specification does not state a file-size limit.',
        actual: `Your file is ${sizeText}.`,
        expected: 'No size rule to check.',
        action: done,
      };
    case 'Image readability':
      return {
        requirement: 'The image must open correctly so its size can be measured.',
        actual: check.detail,
        expected: 'An image that decodes without errors.',
        action: ok ? done : 'The image could not be opened — it may be damaged. Use the original photograph or scan again and try once more.',
      };
    case 'Exact dimensions':
      return {
        requirement: `The image must be exactly ${ctx.spec?.widthPx ?? ''} × ${ctx.spec?.heightPx ?? ''} pixels.`,
        actual: `Your image is ${ctx.widthPx ?? '?'} × ${ctx.heightPx ?? '?'} pixels.`,
        expected: `${ctx.spec?.widthPx ?? ''} × ${ctx.spec?.heightPx ?? ''} pixels.`,
        action: ok ? done : 'Prepare the file again with the tool for this document — it resizes to the exact required dimensions automatically.',
      };
    case 'Exact width':
    case 'Exact height': {
      const isWidth = check.name === 'Exact width';
      const wanted = isWidth ? ctx.spec?.widthPx : ctx.spec?.heightPx;
      const value = isWidth ? ctx.widthPx : ctx.heightPx;
      return {
        requirement: `The image ${isWidth ? 'width' : 'height'} must be exactly ${wanted ?? ''} pixels.`,
        actual: `Your image ${isWidth ? 'width' : 'height'} is ${value ?? '?'} pixels.`,
        expected: `${wanted ?? ''} pixels.`,
        action: ok ? done : 'Prepare the file again with the tool for this document — it resizes to the exact required dimensions automatically.',
      };
    }
    case 'Width range':
    case 'Height range': {
      const isWidth = check.name.startsWith('Width');
      const min = isWidth ? ctx.spec?.minWidthPx : ctx.spec?.minHeightPx;
      const max = isWidth ? ctx.spec?.maxWidthPx : ctx.spec?.maxHeightPx;
      const value = isWidth ? ctx.widthPx : ctx.heightPx;
      return {
        requirement: `The ${isWidth ? 'width' : 'height'} must be between ${min ?? '—'} and ${max ?? '—'} pixels.`,
        actual: `Your ${isWidth ? 'width' : 'height'} is ${value ?? '?'} pixels.`,
        expected: `${min ?? '—'}–${max ?? '—'} pixels.`,
        action: ok ? done : `Prepare the file again and set the ${isWidth ? 'width' : 'height'} inside the allowed range.`,
      };
    }
    case 'Aspect ratio':
      return {
        requirement: `The image shape must match the aspect ratio ${ctx.spec?.aspectRatio ?? ''}.`,
        actual: check.detail,
        expected: `Aspect ratio ${ctx.spec?.aspectRatio ?? ''}.`,
        action:
          check.status === 'REVIEW'
            ? 'The specification states this ratio in a form the tool cannot check automatically. Compare the shape of your image with the notification by eye before submitting.'
            : ok
              ? done
              : 'Crop the image again without stretching it — use the crop controls and keep the required shape.',
      };
    case 'Background rule':
      return {
        requirement: `Background rule from the specification: "${ctx.spec?.backgroundRule ?? ''}".`,
        actual: 'The tool cannot judge a background automatically.',
        expected: 'You confirm the background matches the rule by looking at the preview.',
        action: 'Look at the prepared image. If the background does not match the rule, use a different original photograph or scan taken against the required background.',
      };
    case 'PDF readability':
      return {
        requirement: 'The PDF must open correctly so it can be checked.',
        actual: check.detail,
        expected: 'A readable, unencrypted PDF.',
        action: ok ? done : 'The PDF could not be opened — it may be damaged or password-protected. Save it again without a password, or scan the document again.',
      };
    case 'PDF page count': {
      const expectedPages = check.detail.match(/expected (\d+)/)?.[1];
      if (!expectedPages) {
        // Mandatory at-least-one-page check (no specification count).
        return {
          requirement: 'The PDF must have at least 1 page.',
          actual: `Your PDF has ${ctx.pdfPageCount ?? '?'} page(s).`,
          expected: 'At least 1 page.',
          action: ok ? done : 'This PDF has no pages. Choose the original PDF file with your document in it and try again.',
        };
      }
      return {
        requirement: `The specification expects ${expectedPages} page(s).`,
        actual: `Your PDF has ${ctx.pdfPageCount ?? '?'} page(s).`,
        expected: expectedPages,
        action: ok ? done : 'Add or remove pages with the PDF toolkit (merge, split or extract pages), then check again.',
      };
    }
    case 'Specification review flag':
      return {
        requirement: 'This requirement is flagged for review because the official wording is ambiguous.',
        actual: 'The specification editor marked this rule "needs review".',
        expected: 'You read the original instruction in the official notification.',
        action: 'Open the official notification, read this document\'s instruction in full, and follow the notification if it differs.',
      };
    default:
      return {
        requirement: check.name,
        actual: check.detail,
        expected: check.detail,
        action: ok ? done : 'Correct the file and run the check again.',
      };
  }
}

export interface ValidateOptions {
  /** Expected page count for PDFs, when a specification states one. */
  expectedPdfPages?: number | null;
  /** The browser-reported MIME type of the file, checked for consistency. */
  declaredMime?: string | null;
}

/**
 * Validate a file (as bytes) against a document specification.
 * Pass a null spec to validate basic integrity only (format + readability).
 */
export async function validateFile(
  data: ArrayBuffer | Uint8Array,
  spec: DocumentSpec | null,
  options: ValidateOptions = {},
): Promise<ValidationReport> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const checks: RawCheck[] = [];
  const detected = detectFormat(bytes);
  let widthPx: number | null = null;
  let heightPx: number | null = null;
  let pdfPageCount: number | null = null;

  // --- Format / magic bytes ---
  if (detected === 'UNKNOWN') {
    checks.push({
      name: 'File format',
      status: 'FAIL',
      detail: 'File signature is not a recognised JPEG, PNG or PDF.',
      mandatory: true,
    });
  } else {
    checks.push({
      name: 'File format',
      status: 'PASS',
      detail: `Detected ${detected} from file signature.`,
      mandatory: true,
    });
  }

  // --- Required output format ---
  if (spec?.outputFormat && detected !== 'UNKNOWN') {
    const wanted = spec.outputFormat.toUpperCase();
    checks.push({
      name: 'Required format',
      status: detected === wanted ? 'PASS' : 'FAIL',
      detail:
        detected === wanted
          ? `Output is ${detected}, as required.`
          : `Specification requires ${wanted} but the file is ${detected}.`,
      mandatory: true,
    });
  }

  // --- Accepted input formats (informational for prepared outputs) ---
  if (spec?.acceptedInputFormats && spec.acceptedInputFormats.length > 0 && detected !== 'UNKNOWN') {
    const accepted = spec.acceptedInputFormats.map((f) => f.toUpperCase());
    if (!accepted.includes(detected) && spec.outputFormat?.toUpperCase() !== detected) {
      checks.push({
        name: 'Accepted formats',
        status: 'REVIEW',
        detail: `Specification lists ${accepted.join(', ')}; this file is ${detected}. Confirm this is the prepared output format.`,
        mandatory: false,
      });
    }
  }

  // --- MIME consistency ---
  if (options.declaredMime && detected !== 'UNKNOWN') {
    const expected = MIME_BY_FORMAT[detected] ?? [];
    const consistent = expected.includes(options.declaredMime);
    checks.push({
      name: 'MIME type consistency',
      status: consistent ? 'PASS' : 'FAIL',
      detail: consistent
        ? `Declared type ${options.declaredMime} matches the file signature.`
        : `Declared type ${options.declaredMime} does not match the detected ${detected} signature.`,
      mandatory: true,
    });
  }

  // --- File size ---
  const size = bytes.length;
  if (spec?.minSizeBytes != null) {
    checks.push({
      name: 'Minimum file size',
      status: size >= spec.minSizeBytes ? 'PASS' : 'FAIL',
      detail: `File is ${size} bytes; minimum is ${spec.minSizeBytes} bytes.`,
      mandatory: true,
    });
  }
  if (spec?.maxSizeBytes != null) {
    checks.push({
      name: 'Maximum file size',
      status: size <= spec.maxSizeBytes ? 'PASS' : 'FAIL',
      detail: `File is ${size} bytes; maximum is ${spec.maxSizeBytes} bytes.`,
      mandatory: true,
    });
  }
  if (!spec?.minSizeBytes && !spec?.maxSizeBytes) {
    checks.push({
      name: 'File size',
      status: 'PASS',
      detail: `File is ${size} bytes (no size rule in the specification).`,
      mandatory: false,
    });
  }

  // --- Image dimensions / aspect ---
  if (detected === 'JPEG' || detected === 'PNG') {
    const dims = await imageDimensions(bytes);
    if (!dims) {
      checks.push({
        name: 'Image readability',
        status: 'FAIL',
        detail: 'The image could not be decoded; the file may be corrupted.',
        mandatory: true,
      });
    } else {
      widthPx = dims.w;
      heightPx = dims.h;
      checks.push({
        name: 'Image readability',
        status: 'PASS',
        detail: `Image decodes at ${dims.w} × ${dims.h} px.`,
        mandatory: true,
      });

      if (spec?.widthPx != null && spec?.heightPx != null) {
        const ok = dims.w === spec.widthPx && dims.h === spec.heightPx;
        checks.push({
          name: 'Exact dimensions',
          status: ok ? 'PASS' : 'FAIL',
          detail: ok
            ? `Exactly ${spec.widthPx} × ${spec.heightPx} px, as required.`
            : `Image is ${dims.w} × ${dims.h} px; required exactly ${spec.widthPx} × ${spec.heightPx} px.`,
          mandatory: true,
        });
      } else {
        // A spec may set only one exact dimension (e.g. width, height left
        // blank): that dimension is still checked exactly.
        if (spec?.widthPx != null) {
          const ok = dims.w === spec.widthPx;
          checks.push({
            name: 'Exact width',
            status: ok ? 'PASS' : 'FAIL',
            detail: ok
              ? `Width is exactly ${spec.widthPx} px, as required.`
              : `Image width is ${dims.w} px; required exactly ${spec.widthPx} px.`,
            mandatory: true,
          });
        }
        if (spec?.heightPx != null) {
          const ok = dims.h === spec.heightPx;
          checks.push({
            name: 'Exact height',
            status: ok ? 'PASS' : 'FAIL',
            detail: ok
              ? `Height is exactly ${spec.heightPx} px, as required.`
              : `Image height is ${dims.h} px; required exactly ${spec.heightPx} px.`,
            mandatory: true,
          });
        }
        const rangeChecks: Array<[string, number, number | null, number | null]> = [
          ['Width range', dims.w, spec?.widthPx != null ? null : spec?.minWidthPx ?? null, spec?.widthPx != null ? null : spec?.maxWidthPx ?? null],
          ['Height range', dims.h, spec?.heightPx != null ? null : spec?.minHeightPx ?? null, spec?.heightPx != null ? null : spec?.maxHeightPx ?? null],
        ];
        for (const [label, value, min, max] of rangeChecks) {
          if (min == null && max == null) continue;
          const ok = (min == null || value >= min) && (max == null || value <= max);
          checks.push({
            name: label,
            status: ok ? 'PASS' : 'FAIL',
            detail: `${label.split(' ')[0]} is ${value} px` +
              (min != null ? `, minimum ${min} px` : '') +
              (max != null ? `, maximum ${max} px` : '') + '.',
            mandatory: true,
          });
        }
      }

      const ratioText = spec?.aspectRatio ?? null;
      const ratio = ratioText ? parseAspectRatio(ratioText) : null;
      if (ratioText) {
        if (!ratio) {
          checks.push({
            name: 'Aspect ratio',
            status: 'REVIEW',
            detail: `Specification states aspect ratio "${ratioText}", which could not be parsed automatically. Confirm visually.`,
            mandatory: false,
          });
        } else {
          const actual = dims.w / dims.h;
          const expected = ratio.w / ratio.h;
          const ok = Math.abs(actual - expected) / expected <= 0.01;
          checks.push({
            name: 'Aspect ratio',
            status: ok ? 'PASS' : 'FAIL',
            detail: ok
              ? `Aspect ratio matches ${ratioText}.`
              : `Image aspect is ${actual.toFixed(3)}; required ${ratioText} (${expected.toFixed(3)}).`,
            mandatory: true,
          });
        }
      }
    }

    if (spec?.backgroundRule) {
      checks.push({
        name: 'Background rule',
        status: 'REVIEW',
        detail: `Specification: "${spec.backgroundRule}". Background compliance cannot be verified automatically — confirm visually.`,
        mandatory: false,
      });
    }
  }

  // --- PDF readability / pages ---
  if (detected === 'PDF') {
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
      pdfPageCount = doc.getPageCount();
      checks.push({
        name: 'PDF readability',
        status: 'PASS',
        detail: `PDF loads successfully with ${pdfPageCount} page(s).`,
        mandatory: true,
      });
      // A zero-page PDF is not a valid document, whatever the spec says.
      if (options.expectedPdfPages != null) {
        checks.push({
          name: 'PDF page count',
          status: pdfPageCount >= 1 && pdfPageCount === options.expectedPdfPages ? 'PASS' : 'FAIL',
          detail: `PDF has ${pdfPageCount} page(s); expected ${options.expectedPdfPages}.`,
          mandatory: true,
        });
      } else {
        checks.push({
          name: 'PDF page count',
          status: pdfPageCount >= 1 ? 'PASS' : 'FAIL',
          detail: pdfPageCount >= 1
            ? `PDF has ${pdfPageCount} page(s).`
            : 'PDF has 0 pages; a document must have at least 1 page.',
          mandatory: true,
        });
      }
    } catch {
      checks.push({
        name: 'PDF readability',
        status: 'FAIL',
        detail: 'The PDF could not be opened; it may be corrupted or encrypted.',
        mandatory: true,
      });
    }
  }

  if (spec?.needsReview) {
    checks.push({
      name: 'Specification review flag',
      status: 'REVIEW',
      detail: 'This requirement was marked "needs review" by the specification editor because the official wording is ambiguous. Read the original instruction before submitting.',
      mandatory: false,
    });
  }

  const enrichedChecks: ValidationCheck[] = checks.map((c) => ({
    ...c,
    ...guidanceFor(c, { spec, sizeBytes: size, detected, widthPx, heightPx, pdfPageCount }),
  }));

  const overall: CheckStatus = enrichedChecks.some((c) => c.status === 'FAIL')
    ? 'FAIL'
    : enrichedChecks.some((c) => c.status === 'REVIEW')
      ? 'REVIEW'
      : 'PASS';

  return {
    overall,
    checks: enrichedChecks,
    detectedFormat: detected === 'UNKNOWN' ? null : detected,
    sizeBytes: size,
    widthPx,
    heightPx,
    pdfPageCount,
  };
}

/** Validate a Blob convenience wrapper. */
export async function validateBlob(
  blob: Blob,
  spec: DocumentSpec | null,
  options: ValidateOptions = {},
): Promise<ValidationReport> {
  const buffer = await blob.arrayBuffer();
  return validateFile(buffer, spec, { declaredMime: blob.type || null, ...options });
}

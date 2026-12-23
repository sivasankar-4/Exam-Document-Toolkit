export type Turns = 0 | 1 | 2 | 3;
export type ImagePage = { id: number; file: File; turns: Turns };
export const A4: [number, number] = [595.28, 841.89];
export const PAGE_MARGIN = 36;

// Keep the same validated source for the preview and PDF, including converted HEIF.
export const previewSources = new WeakMap<Blob, {
  source: Blob; thumbnail?: Blob; width: number; height: number; orientation: number; png: boolean;
}>();

// EXIF includes four reflected orientations. Each lookup adds one clockwise turn.
const clockwise = [0, 6, 7, 8, 5, 2, 3, 4, 1];

export function pageLayout(width: number, height: number, orientation: number, turns: Turns, margin = PAGE_MARGIN) {
  for (let i = 0; i < turns; i++) orientation = clockwise[orientation];
  const swapped = orientation >= 5;
  const scale = Math.min(
    (A4[0] - margin * 2) / (swapped ? height : width),
    (A4[1] - margin * 2) / (swapped ? width : height),
  );
  return { w: width * scale, h: height * scale, orientation };
}

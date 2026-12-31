/**
 * Tool pictograms — owner-approved design (2026-12-07). Each tool card gets
 * an original flat pictogram in a single accent colour on a soft tinted
 * 56px rounded tile above the title. The icons are decorative; the card
 * link text carries the meaning, so every SVG is aria-hidden.
 *
 * The small PDF sub-tool icons (20px, no tile) are used inline in the
 * PDF Tools tab labels.
 */

import type { ReactNode } from 'react';

function Tile({ background, children }: { background: string; children: ReactNode }) {
  return (
    <span className="tool-icon-tile" style={{ background }} aria-hidden="true">
      {children}
    </span>
  );
}

export function PhotoIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#EAF1FA">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#2457A7" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x={10} y={7} width={28} height={34} rx={3} />
        <circle cx={24} cy={19} r={5} />
        <path d="M14.5 41c1.2-5.5 5-8.5 9.5-8.5s8.3 3 9.5 8.5" />
        <path d="M5 12V5h7M36 5h7v7M43 36v7h-7M12 43H5v-7" strokeWidth={2} />
      </svg>
    </Tile>
  );
}

export function SignatureIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#E9F0FE">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#175CD3" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 32c4-9 7-13 9-13 1.8 0 1 4.5-.5 8C13 30.5 11 33 9 33c-2.5 0-1.5-5 2-9 4.5-5.2 9-8 11-8 2.2 0 1.2 5-1 9-2 3.6-4.5 6-7 8 5 1 12-1 16-4 2.5-1.9 4-2 5-1" />
        <path d="M6 40h36" />
      </svg>
    </Tile>
  );
}

export function ThumbIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#E8ECF2">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#172B46" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M24 6c8 0 14 6.2 14 14 0 5-1 9-2.5 13" />
        <path d="M10 20c0-3 .8-5.8 2.3-8.2" />
        <path d="M17 20c0-4 3-7 7-7s7 3 7 7c0 6-1 11-3 16" />
        <path d="M24 20c1.8 0 3 1.6 3 3.5 0 5-.7 9-2 13.5" />
        <path d="M13 26c.3 4.5-.3 8.5-1.8 12.5" />
        <path d="M19.5 30c-.3 3.2-1.2 6.3-2.7 9.5" />
      </svg>
    </Tile>
  );
}

export function DeclarationIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#E6F4F7">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#0E7490" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 5h16l8 8v30H12z" />
        <path d="M28 5v8h8" />
        <path d="M17 20c2-1.5 4 1.5 6 0s4 1.5 6 0M17 27c2-1.5 4 1.5 6 0s4 1.5 6 0" />
        <path d="M17 36h9" />
      </svg>
    </Tile>
  );
}

export function PdfIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#FDEEEC">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M13 4h14l8 8v32H13z" />
        <path d="M27 4v8h8" />
        <text x={24} y={33} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#B42318" stroke="none">PDF</text>
      </svg>
    </Tile>
  );
}

export function CustomSpecIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#F1EBFC">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#6941C6" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 13h26M39 13h2" />
        <path d="M7 24h10M23 24h18" />
        <path d="M7 35h22M35 35h6" />
        <circle cx={36} cy={13} r={3.2} fill="#ffffff" />
        <circle cx={20} cy={24} r={3.2} fill="#ffffff" />
        <circle cx={32} cy={35} r={3.2} fill="#ffffff" />
      </svg>
    </Tile>
  );
}

export function CheckDocumentIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#E7F6EC">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#15803D" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M24 4l14 5v11c0 10-6 17.5-14 22C16 37.5 10 30 10 20V9z" />
        <path d="M17.5 24l4.5 4.5L31 19" />
      </svg>
    </Tile>
  );
}

/* Exam-category pictograms — same approved family (owner, 2026-12-07):
 * one original flat pictogram per category on the tinted tile, shown
 * above the category label in the directory and on the home page.
 * Category cards keep the standard small tile (56px, 34px glyph); the
 * label is the big element — text-2xl bold — so the text fills the card
 * (owner's corrected direction, 2026-12-07: small pictogram, big text;
 * the enlarged 88px tiles felt uneasy and were reverted). */

export function SscIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#EAF1FA">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#2457A7" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 19L24 9l16 10" />
        <path d="M11 23h26" />
        <path d="M14 23v12M24 23v12M34 23v12" />
        <path d="M9 39h30" />
        <path d="M6 43h36" />
      </svg>
    </Tile>
  );
}

export function UpscIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#E8ECF2">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#172B46" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M24 12V7" />
        <circle cx={24} cy={5} r={1.6} />
        <path d="M12 24a12 12 0 0 1 24 0" />
        <path d="M9 24h30" />
        <path d="M13 29v8M24 29v8M35 29v8" />
        <path d="M8 41h32" />
      </svg>
    </Tile>
  );
}

export function BankingIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#E9F0FE">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#175CD3" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 16L21 7l14 9" />
        <path d="M9 20h24" />
        <path d="M13 20v11M21 20v11M29 20v11" />
        <path d="M8 35h26" />
        <circle cx={37} cy={37} r={7} />
        <circle cx={37} cy={37} r={3} />
      </svg>
    </Tile>
  );
}

export function RailwaysIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#FDEEEC">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x={12} y={6} width={24} height={28} rx={5} />
        <path d="M16 18v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6" />
        <circle cx={18} cy={26} r={1.8} fill="#B42318" stroke="none" />
        <circle cx={30} cy={26} r={1.8} fill="#B42318" stroke="none" />
        <path d="M19 30.5h10" />
        <path d="M14 42l4-6M34 42l-4-6" />
        <path d="M10 42h28" />
      </svg>
    </Tile>
  );
}

export function NeetIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#E7F6EC">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#15803D" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx={11} cy={7} r={2.2} />
        <circle cx={27} cy={7} r={2.2} />
        <path d="M11 9.5V16a8 8 0 0 0 16 0V9.5" />
        <path d="M19 24v4a10 10 0 0 0 10 10a7 7 0 0 0 7-7v-3" />
        <circle cx={36} cy={24} r={3.5} />
      </svg>
    </Tile>
  );
}

export function JeeIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#F1EBFC">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#6941C6" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 5h16" />
        <path d="M20 5v10.5L10.8 39a3 3 0 0 0 2.8 4h20.8a3 3 0 0 0 2.8-4L28 15.5V5" />
        <path d="M15.5 33c2.5-1.8 5 1.8 7.5 0s5 1.8 9 0" />
        <circle cx={21} cy={38} r={1.6} fill="#6941C6" stroke="none" />
        <circle cx={27.5} cy={36.2} r={1.2} fill="#6941C6" stroke="none" />
      </svg>
    </Tile>
  );
}

export function StatePscIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#E6F4F7">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#0E7490" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 14l11-4 10 4 11-4v22l-11 4-10-4-11 4z" />
        <path d="M19 10v22M29 14v22" />
        <path d="M24 12c3.6 0 6 2.6 6 5.8 0 4.3-6 10.2-6 10.2s-6-5.9-6-10.2C18 14.6 20.4 12 24 12z" fill="#E6F4F7" />
        <circle cx={24} cy={18} r={2.8} />
      </svg>
    </Tile>
  );
}

export function OtherGovtIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#FBF3E2">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#B7791F" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x={7} y={15} width={34} height={22} rx={3} />
        <path d="M18 15v-3a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3" />
        <path d="M7 24h34" />
        <rect x={21} y={21} width={6} height={6} rx={1} fill="#FBF3E2" />
      </svg>
    </Tile>
  );
}

export function OtherEntranceIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#E9F0FE">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#175CD3" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M24 12L4 21l20 9 20-9z" />
        <path d="M14 26v7c0 3 4.5 5 10 5s10-2 10-5v-7" />
        <path d="M44 21v9" />
        <circle cx={44} cy={33} r={1.8} fill="#175CD3" stroke="none" />
      </svg>
    </Tile>
  );
}

/* How It Works step pictograms — same family, one per step. */

export function StepFindIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#EAF1FA">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#2457A7" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 4h12l6 6v20H15z" />
        <path d="M27 4v6h6" />
        <path d="M19 17h9M19 23h6" />
        <circle cx={31} cy={33} r={6} />
        <path d="M35.5 37.5L41 43" />
      </svg>
    </Tile>
  );
}

export function StepPrepareIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#F1EBFC">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#6941C6" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x={5} y={7} width={30} height={30} rx={2} />
        <path d="M7 31l8-8 6 6 5-5 7 7" />
        <path d="M41 10v9" />
        <circle cx={41} cy={16} r={2.6} fill="#ffffff" />
        <path d="M41 27v9" />
        <circle cx={41} cy={30} r={2.6} fill="#ffffff" />
      </svg>
    </Tile>
  );
}

export function StepDownloadIcon({ size = 34 }: { size?: number }) {
  return (
    <Tile background="#E7F6EC">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#15803D" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M24 5v17" />
        <path d="M16.5 15.5L24 23l7.5-7.5" />
        <path d="M5 30v8a4 4 0 0 0 4 4h30a4 4 0 0 0 4-4v-8" />
        <path d="M18 35.5l4.5 4.5L31 31.5" />
      </svg>
    </Tile>
  );
}

/* Small PDF sub-tool icons — 20px, inline with the PDF Tools tab labels. */

export function InspectIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx={21} cy={21} r={11} />
      <path d="M29 29l11 11" />
    </svg>
  );
}

export function ImagesToPdfIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x={5} y={10} width={16} height={20} rx={2} />
      <path d="M27 20h9M32 14l6 6-6 6" />
      <path d="M30 34h13v10H30z" />
    </svg>
  );
}

export function MergeIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x={5} y={8} width={15} height={20} rx={2} />
      <rect x={28} y={8} width={15} height={20} rx={2} />
      <path d="M12 36h24M24 31v10M19 38l5 5 5-5" />
    </svg>
  );
}

export function SplitIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x={14} y={5} width={20} height={38} rx={2} />
      <path d="M24 5v38" strokeDasharray="4 5" />
    </svg>
  );
}

export function OrganizeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 40V8l-7 7m7-7 7 7m15-7v32l-7-7m7 7 7-7" />
    </svg>
  );
}

export function SplitZipIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M24 5v10H11v7m13-7h13v7" />
      <rect x="4" y="24" width="14" height="18" rx="2" />
      <rect x="30" y="24" width="14" height="18" rx="2" />
    </svg>
  );
}

export function A4Icon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x={9} y={4} width={30} height={40} rx={3} />
      <path d="M15 19v-8h8m2 26h8v-8M16 12l7 7m2 10 7 7" />
    </svg>
  );
}

export function RotateIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M40 24a16 16 0 1 1-4.7-11.3" />
      <path d="M40 5v9h-9" />
    </svg>
  );
}

export function CompressIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#B42318" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 8l10 10M40 8L30 18M8 40l10-10M40 40L30 30" />
      <rect x={19} y={19} width={10} height={10} rx={1.5} />
    </svg>
  );
}

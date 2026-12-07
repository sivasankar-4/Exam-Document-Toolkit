import { Link } from 'react-router-dom';
import {
  CheckDocumentIcon,
  CustomSpecIcon,
  DeclarationIcon,
  PdfIcon,
  PhotoIcon,
  SignatureIcon,
  ThumbIcon,
} from '../components/ToolIcons';

const TOOLS = [
  { to: '/tools/photo', title: 'Photo Maker', text: 'Crop, resize and compress a photograph to exact pixels and KB.', icon: PhotoIcon },
  { to: '/tools/signature', title: 'Signature Maker', text: 'White background, contrast, exact size — strokes preserved.', icon: SignatureIcon },
  { to: '/tools/thumb', title: 'Thumb Impression Maker', text: 'Crop and size a thumb impression.', icon: ThumbIcon },
  { to: '/tools/declaration', title: 'Declaration Maker', text: 'Trim and size a handwritten declaration.', icon: DeclarationIcon },
  { to: '/tools/pdf', title: 'PDF Toolkit', text: 'Image to PDF, merge, split, rotate, inspect, compress.', icon: PdfIcon },
  { to: '/tools/custom', title: 'Custom Specification', text: 'Start from the exact rules in your own notification.', icon: CustomSpecIcon },
  { to: '/tools/pdf', title: 'Check a Document', text: 'Validate a file against the recorded official rules, with reasons.', icon: CheckDocumentIcon },
];

export default function IndependentTools() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="type-h1">Independent tools</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Use any tool on its own, without selecting an examination. Enter the dimensions and file
          size from your notification, prepare the file, and check the validation result. Everything
          runs in your browser.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => (
          <Link key={tool.title} to={tool.to} className="card transition hover:border-brand-300 hover:bg-brand-50">
            <tool.icon />
            <p className="font-semibold text-brand-800">{tool.title}</p>
            <p className="mt-1 text-sm text-slate-600">{tool.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

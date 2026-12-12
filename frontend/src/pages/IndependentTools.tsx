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
  { to: '/tools/photo', title: 'Photo Resizer', text: 'Make a photo to the exact size you need.', icon: PhotoIcon },
  { to: '/tools/signature', title: 'Signature Resizer', text: 'Clean background, exact size.', icon: SignatureIcon },
  { to: '/tools/thumb', title: 'Thumb Impression Resizer', text: 'Crop and size a thumb impression.', icon: ThumbIcon },
  { to: '/tools/declaration', title: 'Declaration Resizer', text: 'Trim and size a handwritten declaration.', icon: DeclarationIcon },
  { to: '/tools/pdf', title: 'PDF Tools', text: 'Merge, split, rotate and compress PDFs.', icon: PdfIcon },
  { to: '/tools/custom', title: 'Set Image Size Yourself', text: 'Enter the required width, height and file size from your exam notice.', icon: CustomSpecIcon },
  { to: '/tools/pdf', title: 'Check a PDF', text: 'See its size and page count, and check if it opens.', icon: CheckDocumentIcon },
];

export default function IndependentTools() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="type-h1">Independent tools</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Use any tool on its own. Everything runs in your browser.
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

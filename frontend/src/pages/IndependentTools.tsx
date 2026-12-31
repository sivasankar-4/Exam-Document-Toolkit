import { Link } from 'react-router-dom';
import WebpConverter from '../components/WebpConverter';
import { TOOLS } from './toolCards';

export default function IndependentTools() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="type-h1">Independent tools</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Choose a tool. Your files stay on this device.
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
      <WebpConverter />
    </div>
  );
}

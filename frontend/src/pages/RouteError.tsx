import { useRouteError } from 'react-router-dom';

// Keep this in the entry bundle so recovery still renders when a route chunk fails.
export default function RouteError() {
  const error = useRouteError();
  const moduleFailed = error instanceof Error &&
    /dynamically imported module|importing a module script|module script failed|loading chunk|preload css/i.test(error.message);
  return (
    <main className="card mx-auto my-8 max-w-reading space-y-4">
      <h1 className="type-h1" role="alert">
        {moduleFailed ? 'This tool could not load' : 'This page could not open'}
      </h1>
      <p>{navigator.onLine === false
        ? 'You appear to be offline. Reconnect, then reload this page.'
        : 'Check your connection and reload to get the latest version. If it still fails, open this page in a new tab.'}</p>
      <p>You may need to select your files again after reloading.</p>
      <div className="flex flex-wrap gap-3">
        <button className="btn-primary" onClick={() => window.location.reload()}>Reload page</button>
        <a className="btn-secondary" href="/tools">All tools</a>
        <a className="btn-secondary" href="/contact">Report a problem</a>
      </div>
    </main>
  );
}

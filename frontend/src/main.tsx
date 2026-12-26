import '@fontsource-variable/inter';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import App from './App';
import RouteError from './pages/RouteError';
import './index.css';

// Data router (Phase 3 Prompt 7): enables useBlocker so Back, Forward,
// link and programmatic navigation all pass through the unsaved-changes
// guard. The app's own <Routes> tree renders inside the catch-all route.
const router = createBrowserRouter([{ path: '*', element: <App />, errorElement: <RouteError /> }]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
    <Analytics />
  </React.StrictMode>,
);

// PWA: register the app-shell service worker in production builds only.
// The worker caches static shell assets only — never API responses and never
// anything derived from a user's documents (see public/sw.js).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Registration failure (unsupported browser, non-secure context) must
      // never break the app; it simply runs without the offline shell.
    });
  });
}

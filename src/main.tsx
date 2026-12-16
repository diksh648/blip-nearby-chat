import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/dm-sans';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        // The first page load happens before the worker controls it. Send every
        // file that load used so the app also opens on the next load with no network.
        const assets = [window.location.href, ...performance.getEntriesByType('resource').map((entry) => entry.name)];
        const urls = Array.from(new Set(assets)).filter((url) => {
          try {
            return new URL(url).origin === window.location.origin;
          } catch {
            return false;
          }
        });
        registration.active?.postMessage({ type: 'CACHE_URLS', urls });
      })
      .catch(() => {
        // The app still works online when service workers are not available.
      });
  });
}

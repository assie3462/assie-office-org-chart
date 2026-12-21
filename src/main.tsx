import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// All UI language changes are handled by React state and components.
createRoot(document.getElementById('root')!).render(<App />);

// PWA: register the app-shell service worker (production only, so dev /
// AI Studio preview never serve stale code). Registration failure is silent.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

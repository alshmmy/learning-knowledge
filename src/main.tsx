import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (
  import.meta.env.MODE !== 'singlefile' &&
  typeof window !== 'undefined' &&
  window.location.protocol !== 'file:'
) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      registerSW({ immediate: true });
    })
    .catch(() => {});
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
  (window as unknown as { __K12_APP_MOUNTED__?: boolean }).__K12_APP_MOUNTED__ =
    true;
}

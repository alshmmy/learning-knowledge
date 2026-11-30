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

createRoot(document.getElementById('root')!).render(<App />);

import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const key = 'kurogane_preload_reloaded';
      if (!window.sessionStorage.getItem(key)) {
        window.sessionStorage.setItem(key, '1');
        event.preventDefault();
        window.location.reload();
      }
    } catch {
      // Ignore storage restrictions in private browsing
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);

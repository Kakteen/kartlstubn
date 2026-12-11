import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

registerSW({
  immediate: true,
  onRegisteredSW(swUrl, registration) {
    if (!registration) return;
    // Check hourly for a newer service worker so installed PWAs pick up
    // updates without staying on a stale build indefinitely.
    setInterval(
      () => {
        void registration.update();
      },
      60 * 60 * 1000,
    );
    void swUrl;
  },
});

createRoot(document.getElementById('root')!).render(<App />);

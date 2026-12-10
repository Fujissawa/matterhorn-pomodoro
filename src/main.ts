import './styles/index.css';
import { init } from './app';

init();

// Offline support. Only in the normal site build, and only on https or localhost (browser rule).
if (__PWA__ && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* no service worker (private mode, blocked): the app still works online */
    });
  });
}

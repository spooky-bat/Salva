import { createRoot } from 'react-dom/client';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-ext-400.css';
import '@fontsource/plus-jakarta-sans/latin-ext-500.css';
import '@fontsource/plus-jakarta-sans/latin-ext-600.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-ext-400.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import './styles/globals.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<App />);

// Splash screen: widoczny minimum 1,5 s od startu strony, potem płynnie znika.
const SPLASH_MIN_MS = 3000;
const SPLASH_FADE_MS = 260;
const splash = document.getElementById('app-splash');
if (splash && document.documentElement.classList.contains('salva-splash-off')) {
  splash.remove();
} else if (splash) {
  const splashStart = (window as unknown as { __salvaSplashStart?: number })
    .__salvaSplashStart;
  const startedAt =
    typeof splashStart === 'number' ? splashStart : performance.now();
  const elapsed = performance.now() - startedAt;
  const remaining = Math.max(0, SPLASH_MIN_MS - elapsed);
  window.setTimeout(() => {
    splash.classList.add('salva-splash-hide');
    window.setTimeout(() => splash.remove(), SPLASH_FADE_MS);
  }, remaining);
}


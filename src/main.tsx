import { createRoot } from 'react-dom/client';

// Import polyfills first
import './lib/polyfills.ts';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import App from './App.tsx';
import { setupNativeApp } from '@/lib/remedy/native';
import { setupPwa } from '@/lib/remedy/pwa';
import './index.css';

// Readex Pro: the Arabic face (bundled locally; CSP allows self-hosted fonts only).
// Latin text uses the phone's system font; see --font-sans in index.css.
import '@fontsource-variable/readex-pro';

setupNativeApp();
setupPwa();

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

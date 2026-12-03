import { createRoot } from 'react-dom/client';

// Import polyfills first
import './lib/polyfills.ts';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import App from './App.tsx';
import './index.css';

// Noto Sans for Latin text, Noto Sans Arabic for Arabic (bundled locally; CSP allows self-hosted fonts only)
import '@fontsource-variable/noto-sans';
import '@fontsource-variable/noto-sans-arabic';

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

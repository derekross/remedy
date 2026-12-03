import { createRoot } from 'react-dom/client';

// Import polyfills first
import './lib/polyfills.ts';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import App from './App.tsx';
import './index.css';

// Readex Pro: one variable family that draws both Latin and Arabic (bundled locally; CSP allows self-hosted fonts only)
import '@fontsource-variable/readex-pro';

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

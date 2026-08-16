
import './env-init';
import React from 'react';
import ReactDOM from 'react-dom/client';
import './src/index.css';
import App from './App';
import { HelmetProvider } from 'react-helmet-async';
import ErrorBoundary from './ErrorBoundary';

const rootElement = document.getElementById('root');
console.log('[BOOT] Root element found:', !!rootElement);
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

console.log('[BOOT] Rendering root...');
const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <HelmetProvider>
        <App />
      </HelmetProvider>
    </ErrorBoundary>
  </React.StrictMode>
);

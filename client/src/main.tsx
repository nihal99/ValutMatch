import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { VaultErrorBoundary } from './components/VaultErrorBoundary';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <VaultErrorBoundary>
      <App />
    </VaultErrorBoundary>
  </StrictMode>,
);

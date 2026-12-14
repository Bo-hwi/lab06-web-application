import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createFirebaseAuthClient } from './lib/firebase';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root container #root is missing from index.html');
}

// Created once, outside React, so useAuth() sees a stable client and subscribes exactly once.
const authClient = createFirebaseAuthClient();

createRoot(container).render(
  <StrictMode>
    <App authClient={authClient} />
  </StrictMode>,
);
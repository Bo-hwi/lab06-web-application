import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createFirebaseAuthClient } from './lib/firebaseAuthClient';
import './styles.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root container #root is missing from index.html');
}

const authClient = createFirebaseAuthClient();

createRoot(container).render(
  <StrictMode>
    <App authClient={authClient} />
  </StrictMode>,
);

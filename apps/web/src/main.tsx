import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import * as Sentry from '@sentry/react';
import { Root } from './Root';
import { ErrorFallback } from './components/ErrorFallback';
import { readObservabilityConfig, readPusherConfig } from './lib/env';
import { createFirebaseAuthClient } from './lib/firebaseAuthClient';
import { initObservability } from './lib/observability';
import './styles.css';

initObservability(readObservabilityConfig());

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root container #root is missing from index.html');
}

const authClient = createFirebaseAuthClient();

createRoot(container).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<ErrorFallback />}>
      <BrowserRouter>
        <Root authClient={authClient} realtime={readPusherConfig()} />
      </BrowserRouter>
    </Sentry.ErrorBoundary>
  </StrictMode>,
);

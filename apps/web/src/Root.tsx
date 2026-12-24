import { NavLink, Route, Routes } from 'react-router';
import { AgentTools } from './agent/AgentTools';
import { App } from './App';
import { DossierPage } from './features/dossier/DossierPage';
import { TrackerPage } from './features/mandan/TrackerPage';
import { ReelsPage } from './features/reels/ReelsPage';
import type { AuthClient } from './lib/authClient';
import type { PusherClientConfig } from './lib/env';
import type { SubmissionStore } from './lib/offlineQueue';
import { SessionProvider } from './state/session';

export interface RootProps {
  authClient: AuthClient;
  realtime?: PusherClientConfig | null;
  submissionStore?: SubmissionStore | null;
}

export function Root({ authClient, realtime = null, submissionStore = null }: RootProps) {
  return (
    <SessionProvider authClient={authClient} realtime={realtime}>
      <nav aria-label="Main" className="site-nav">
        <NavLink to="/" end>
          Evidence feed
        </NavLink>
        <NavLink to="/dossier/himass">Dossiers</NavLink>
        <NavLink to="/reels">Reels</NavLink>
        <NavLink to="/man-dan">Man Dan FC tracker</NavLink>
      </nav>
      <Routes>
        <Route path="/" element={<App submissionStore={submissionStore} />} />
        <Route path="/dossier/:id" element={<DossierPage />} />
        <Route path="/reels" element={<ReelsPage />} />
        <Route path="/man-dan" element={<TrackerPage />} />
        <Route
          path="*"
          element={
            <main className="app-main">
              <h1>Page not found</h1>
              <p>
                <NavLink to="/">Back to the evidence feed</NavLink>
              </p>
            </main>
          }
        />
      </Routes>
      <AgentTools />
    </SessionProvider>
  );
}

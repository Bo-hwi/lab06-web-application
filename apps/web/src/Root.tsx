import { NavLink, Route, Routes } from 'react-router';
import { App } from './App';
import { TrackerPage } from './features/mandan/TrackerPage';
import type { AuthClient } from './lib/authClient';
import type { PusherClientConfig } from './lib/env';
import type { SubmissionStore } from './lib/offlineQueue';

export interface RootProps {
  authClient: AuthClient;
  realtime?: PusherClientConfig | null;
  submissionStore?: SubmissionStore | null;
}

export function Root({ authClient, realtime = null, submissionStore = null }: RootProps) {
  return (
    <>
      <nav aria-label="Main" className="site-nav">
        <NavLink to="/" end>
          Evidence feed
        </NavLink>
        <NavLink to="/man-dan">Man Dan FC tracker</NavLink>
      </nav>
      <Routes>
        <Route path="/" element={<App authClient={authClient} realtime={realtime} submissionStore={submissionStore} />} />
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
    </>
  );
}

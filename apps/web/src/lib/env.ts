import { z } from 'zod';

const EnvSchema = z.object({
  VITE_API_BASE_URL: z.string().default(''),
  VITE_FIREBASE_API_KEY: z.string().optional(),
  VITE_FIREBASE_AUTH_DOMAIN: z.string().optional(),
  VITE_FIREBASE_PROJECT_ID: z.string().optional(),
  VITE_FIREBASE_APP_ID: z.string().optional(),
  VITE_PUSHER_KEY: z.string().optional(),
  VITE_PUSHER_CLUSTER: z.string().optional(),
});

const env = EnvSchema.parse(import.meta.env);

/** Empty string means "same origin", which the Vite dev proxy forwards to the API. */
export const apiBaseUrl = env.VITE_API_BASE_URL.replace(/\/$/, '');

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

/** Returns null when Firebase is not configured, so the feed still works read-only. */
export function readFirebaseConfig(): FirebaseWebConfig | null {
  const { VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID } = env;
  if (!VITE_FIREBASE_API_KEY || !VITE_FIREBASE_AUTH_DOMAIN || !VITE_FIREBASE_PROJECT_ID || !VITE_FIREBASE_APP_ID) {
    return null;
  }
  return {
    apiKey: VITE_FIREBASE_API_KEY,
    authDomain: VITE_FIREBASE_AUTH_DOMAIN,
    projectId: VITE_FIREBASE_PROJECT_ID,
    appId: VITE_FIREBASE_APP_ID,
  };
}

export interface PusherClientConfig {
  key: string;
  cluster: string;
}

/** Returns null when Pusher is not configured; the feed then works without live updates. */
export function readPusherConfig(): PusherClientConfig | null {
  if (!env.VITE_PUSHER_KEY || !env.VITE_PUSHER_CLUSTER) return null;
  return { key: env.VITE_PUSHER_KEY, cluster: env.VITE_PUSHER_CLUSTER };
}

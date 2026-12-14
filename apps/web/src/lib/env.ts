import { z } from 'zod';

/**
 * Public client configuration only. Every value here ends up in the browser bundle,
 * so storage secrets (Cloudinary API secret, R2 secret key) must never be listed.
 * `z.object` strips unknown keys: a stray `VITE_*_SECRET` in `.env` is dropped, not exported.
 */
export const ClientEnvSchema = z.object({
  VITE_API_BASE_URL: z.string().default(''),
  VITE_FIREBASE_API_KEY: z.string().min(1).optional(),
  VITE_FIREBASE_AUTH_DOMAIN: z.string().min(1).optional(),
  VITE_FIREBASE_PROJECT_ID: z.string().min(1).optional(),
  VITE_FIREBASE_APP_ID: z.string().min(1).optional(),
  VITE_PUSHER_KEY: z.string().min(1).optional(),
  VITE_PUSHER_CLUSTER: z.string().min(1).optional(),
});

export type ClientEnv = z.infer<typeof ClientEnvSchema>;

export function parseClientEnv(source: Record<string, unknown>): ClientEnv {
  const result = ClientEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid client environment: ${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const env = parseClientEnv(import.meta.env);

/** Empty string means "same origin", which the Vite dev proxy forwards to the API. */
export const apiBaseUrl = env.VITE_API_BASE_URL.replace(/\/$/, '');

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

/** Returns null when Firebase is not configured, so the feed still renders read-only. */
export function readFirebaseConfig(source: ClientEnv = env): FirebaseWebConfig | null {
  const { VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID } =
    source;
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
export function readPusherConfig(source: ClientEnv = env): PusherClientConfig | null {
  if (!source.VITE_PUSHER_KEY || !source.VITE_PUSHER_CLUSTER) return null;
  return { key: source.VITE_PUSHER_KEY, cluster: source.VITE_PUSHER_CLUSTER };
}
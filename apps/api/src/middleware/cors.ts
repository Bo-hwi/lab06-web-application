import type { RequestHandler } from 'express';

// `sentry-trace` and `baggage` are sent by the web app's Sentry browser tracing to every request aimed at this API
// (tracePropagationTargets). Without them in the allow-list the browser blocks the request at preflight.
const ALLOWED_HEADERS = ['Authorization', 'Content-Type', 'sentry-trace', 'baggage'].join(',');

/**
 * Allows exactly the configured web origins (e.g. the Vercel URL). No wildcard: the API accepts bearer tokens.
 * Preflight requests are answered here with 204.
 */
export function createCors(allowedOrigins: readonly string[]): RequestHandler {
  const allowed = new Set(allowedOrigins.map((origin) => origin.replace(/\/$/, '')));

  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowed.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', ALLOWED_HEADERS);
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}

import type { RequestHandler } from 'express';

/**
 * Sent with every response, including errors and CORS preflights.
 * The API returns JSON only, so the CSP forbids loading or framing anything.
 * Cross-Origin-Resource-Policy blocks no-cors embedding from other sites; the allowed web origin is unaffected because
 * it reads the API through CORS.
 */
const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-site',
} as const;

export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.set(SECURITY_HEADERS);
  next();
};

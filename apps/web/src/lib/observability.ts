import * as Sentry from '@sentry/react';
import type { ObservabilityConfig } from './env';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Error tracking and Real User Monitoring. browserTracingIntegration records page loads and navigations
 * and attaches LCP, CLS and INP to them, so no manual Web Vitals code is needed.
 * Trace headers are only sent to our own API (and localhost), never to third parties such as Cloudinary.
 */
export function initObservability(config: ObservabilityConfig | null): boolean {
  if (!config) return false;

  const tracePropagationTargets: Array<string | RegExp> = ['localhost'];
  if (config.apiBaseUrl) tracePropagationTargets.push(new RegExp(`^${escapeRegExp(config.apiBaseUrl)}`));

  Sentry.init({
    dsn: config.dsn,
    environment: config.environment,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: config.tracesSampleRate,
    tracePropagationTargets,
  });
  return true;
}

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorFallback } from '../src/components/ErrorFallback';
import { initObservability } from '../src/lib/observability';

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  browserTracingIntegration: vi.fn(() => ({ name: 'BrowserTracing' })),
}));
vi.mock('@sentry/react', () => sentry);

beforeEach(() => {
  sentry.init.mockClear();
});
afterEach(cleanup);

describe('initObservability', () => {
  it('does nothing without a DSN', () => {
    expect(initObservability(null)).toBe(false);
    expect(sentry.init).not.toHaveBeenCalled();
  });

  it('initialises Sentry with browser tracing and our API as the only extra trace target', () => {
    const enabled = initObservability({
      dsn: 'https://public@o0.ingest.sentry.io/0',
      environment: 'production',
      tracesSampleRate: 0.2,
      apiBaseUrl: 'https://lab06-api.onrender.com',
    });

    expect(enabled).toBe(true);
    expect(sentry.browserTracingIntegration).toHaveBeenCalled();
    const options = sentry.init.mock.calls[0]?.[0] as {
      tracesSampleRate: number;
      tracePropagationTargets: Array<string | RegExp>;
    };
    expect(options.tracesSampleRate).toBe(0.2);
    const [local, api] = options.tracePropagationTargets;
    expect(local).toBe('localhost');
    expect(api).toBeInstanceOf(RegExp);
    expect((api as RegExp).test('https://lab06-api.onrender.com/api/v2/posts')).toBe(true);
    expect((api as RegExp).test('https://api.cloudinary.com/v1_1/demo/image/upload')).toBe(false);
  });
});

describe('ErrorFallback', () => {
  it('announces the failure and offers a reload', () => {
    render(<ErrorFallback />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
  });
});

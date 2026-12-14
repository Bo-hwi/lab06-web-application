import { afterEach, beforeEach, expect, vi } from 'vitest';

// Tells React that tests wrap updates in act(); without it React 19 prints
// "The current testing environment is not configured to support act(...)".
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

// AC-12: any console.error / console.warn during a test fails that test
// (missing keys, act warnings, invalid DOM nesting, ...).
let errorSpy: ReturnType<typeof vi.spyOn>;
let warnSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  errorSpy = vi.spyOn(console, 'error');
  warnSpy = vi.spyOn(console, 'warn');
});

afterEach(() => {
  const calls = [...errorSpy.mock.calls, ...warnSpy.mock.calls];
  errorSpy.mockRestore();
  warnSpy.mockRestore();
  expect(calls, 'console.error / console.warn was called during the test').toEqual([]);
});
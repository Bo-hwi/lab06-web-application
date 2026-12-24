import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AgentTools } from '../src/agent/AgentTools';
import type { ToolContext, WebMcpTool } from '../src/agent/tools';
import { SessionProvider } from '../src/state/session';
import { createFakeAuthClient, jsonResponse } from './fixtures';

const ALICE = { uid: 'uid-alice', displayName: 'Alice' };

async function setup(user: typeof ALICE | null = ALICE) {
  const tools = new Map<string, WebMcpTool>();
  const signals: AbortSignal[] = [];
  document.modelContext = {
    registerTool: (tool, { signal }) => {
      tools.set(tool.name, tool);
      signals.push(signal);
    },
  };
  const fetchMock = vi.fn(async () => jsonResponse({ key: 'petition', count: 3, counted: true }, 201));
  vi.stubGlobal('fetch', fetchMock);
  const view = render(
    <SessionProvider authClient={createFakeAuthClient(user).client}>
      <AgentTools />
    </SessionProvider>,
  );
  await vi.waitFor(() => expect(tools.size).toBe(3));
  const call = (name: string, input: unknown = {}, context?: ToolContext) => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`${name} is not registered`);
    return tool.execute(input, context);
  };
  return { tools, signals, fetchMock, view, call };
}

afterEach(() => {
  cleanup();
  delete document.modelContext;
  vi.unstubAllGlobals();
});

describe('WebMCP tools', () => {
  it('marks only sign_petition as a write', async () => {
    const { tools } = await setup();
    expect([...tools.values()].filter((tool) => !tool.annotations.readOnlyHint).map((tool) => tool.name)).toEqual(['sign_petition']);
  });

  it('reads dossiers without asking, and rejects unknown ids and extra fields', async () => {
    const { call } = await setup();
    expect(JSON.parse(await call('get_dossier', { id: 'himass' })).statements).toHaveLength(2);
    await expect(call('get_dossier', { id: 'nobody' })).rejects.toThrow();
    await expect(call('list_dossiers', { extra: 1 })).rejects.toThrow();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('sends nothing until the user approves', async () => {
    const { call, fetchMock } = await setup();
    const result = call('sign_petition');
    const approve = await screen.findByRole('button', { name: 'Approve' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.activeElement?.textContent).toBe('Deny');

    await userEvent.click(approve);
    expect(JSON.parse(await result)).toEqual({ count: 3, counted: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends nothing when the user denies', async () => {
    const { call, fetchMock } = await setup();
    const result = expect(call('sign_petition')).rejects.toThrow('Action canceled by user');
    await userEvent.click(await screen.findByRole('button', { name: 'Deny' }));
    await result;
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('runs the dialog inside requestUserInteraction, and trusts nothing but an explicit true', async () => {
    const { call, fetchMock } = await setup();
    const requestUserInteraction = vi.fn(async (ask: () => Promise<boolean>) => ask());
    const result = call('sign_petition', {}, { requestUserInteraction });
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await result;
    expect(requestUserInteraction).toHaveBeenCalledTimes(1);

    await expect(call('sign_petition', {}, { requestUserInteraction: async () => 'yes' })).rejects.toThrow('canceled');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('closes the dialog and sends nothing when the agent aborts', async () => {
    const { call, fetchMock } = await setup();
    const controller = new AbortController();
    const result = expect(call('sign_petition', {}, { signal: controller.signal })).rejects.toThrow('canceled');
    await screen.findByRole('button', { name: 'Approve' });
    controller.abort();
    await result;
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails after approval when nobody is signed in', async () => {
    const { call, fetchMock } = await setup(null);
    const result = expect(call('sign_petition')).rejects.toThrow('The user is not signed in');
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await result;
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('unregisters the tools on unmount', async () => {
    const { view, signals } = await setup();
    view.unmount();
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });
});

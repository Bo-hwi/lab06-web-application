import { z } from 'zod';
import { signPetition } from '../api/client';
import { dossiers, findDossier, storiesOf } from '../features/dossier/dossiers';
import type { AuthClient } from '../lib/authClient';
import type { ConsentBroker } from './consentBroker';

/** What the browser passes to a tool. Typed here because lib.dom has no WebMCP types yet. */
export interface ToolContext {
  signal?: AbortSignal;
  requestUserInteraction?: (interact: () => Promise<boolean>) => Promise<unknown>;
}

export interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: unknown;
  annotations: { readOnlyHint: boolean };
  execute: (input: unknown, context?: ToolContext) => Promise<string>;
}

const NoInput = z.strictObject({});
const DossierInput = z.strictObject({ id: z.enum(dossiers.map((dossier) => dossier.id)).describe('Dossier id from list_dossiers') });

export function createTools({ authClient, broker }: { authClient: AuthClient; broker: ConsentBroker }): WebMcpTool[] {
  return [
    {
      name: 'list_dossiers',
      description: 'Lists the dossiers on this site. Read-only.',
      inputSchema: z.toJSONSchema(NoInput),
      annotations: { readOnlyHint: true },
      execute: async (input) => {
        NoInput.parse(input ?? {});
        return JSON.stringify(dossiers.map(({ id, title, summary }) => ({ id, title, summary })));
      },
    },
    {
      name: 'get_dossier',
      description: 'Returns one dossier with its dated, sourced statements. Read-only. Makes no claim about guilt.',
      inputSchema: z.toJSONSchema(DossierInput),
      annotations: { readOnlyHint: true },
      execute: async (input) => {
        const dossier = findDossier(DossierInput.parse(input).id);
        if (!dossier) throw new Error('Dossier not found');
        return JSON.stringify({ ...dossier, statements: storiesOf(dossier) });
      },
    },
    {
      name: 'sign_petition',
      description: 'Signs the petition as the signed-in user. Write action: the user must approve it in the page first.',
      inputSchema: z.toJSONSchema(NoInput),
      annotations: { readOnlyHint: false },
      execute: async (input, context = {}) => {
        NoInput.parse(input ?? {});
        const ask = () =>
          broker.request(
            { toolName: 'sign_petition', reason: 'An AI agent wants to sign the petition with your account.' },
            context.signal,
          );
        // The browser pauses the agent when it supports requestUserInteraction; the page asks in both cases.
        const approved = context.requestUserInteraction ? await context.requestUserInteraction(ask) : await ask();
        if (approved !== true) throw new Error('Action canceled by user');

        const token = await authClient.getIdToken();
        if (!token) throw new Error('The user is not signed in');
        const { count, counted } = await signPetition(token, context.signal);
        return JSON.stringify({ count, counted });
      },
    },
  ];
}

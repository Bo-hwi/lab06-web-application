import { useEffect, useState } from 'react';
import { useAuthClient } from '../state/session';
import { ConsentDialog } from './ConsentDialog';
import { createConsentBroker } from './consentBroker';
import { createTools } from './tools';
import type { WebMcpTool } from './tools';

interface ModelContext {
  registerTool: (tool: WebMcpTool, options: { signal: AbortSignal }) => unknown;
}

declare global {
  interface Document {
    modelContext?: ModelContext;
  }
}

/** Offers the tools to a browser agent (WebMCP). In browsers without `document.modelContext` it does nothing. */
export function AgentTools() {
  const authClient = useAuthClient();
  const [broker] = useState(createConsentBroker);

  useEffect(() => {
    const { modelContext } = document;
    if (!modelContext) return;
    const controller = new AbortController();
    for (const tool of createTools({ authClient, broker })) {
      Promise.resolve()
        .then(() => modelContext.registerTool(tool, { signal: controller.signal }))
        .catch((err: unknown) => {
          if (!controller.signal.aborted) console.error(`WebMCP tool ${tool.name} was not registered`, err);
        });
    }
    return () => {
      controller.abort();
      broker.deny();
    };
  }, [authClient, broker]);

  return <ConsentDialog broker={broker} />;
}

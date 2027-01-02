import { test, expect } from '@playwright/test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { launchApp, openFirstNote } from './fixtures.js';

interface Connection {
  url: string;
  token: string;
  mcpCommand: string;
  mcpArgs: string[];
  mcpEnv: Record<string, string>;
}

type Bridge = {
  dripnex: {
    localServer: {
      start: () => Promise<unknown>;
      connectionInfo: () => Promise<Connection>;
      setWrites: (writes: boolean) => Promise<unknown>;
    };
  };
};

/** Starts the server exactly as the command in Settings → Integrations does. */
test('an agent can read notes, and write only once the user allows it', async () => {
  const { window, userDataDir, cleanup } = await launchApp();
  const agent = new Client({ name: 'e2e-agent', version: '1.0.0' });
  try {
    await openFirstNote(window);
    const info = await window.evaluate(async () => {
      const { localServer } = (globalThis as unknown as Bridge).dripnex;
      await localServer.start();
      return localServer.connectionInfo();
    });
    await agent.connect(
      new StdioClientTransport({
        command: info.mcpCommand,
        args: info.mcpArgs,
        env: {
          ...info.mcpEnv,
          DRIPNEX_DATA_DIR: userDataDir,
          DRIPNEX_LOCAL_SERVER_URL: info.url,
          DRIPNEX_LOCAL_TOKEN: info.token,
        },
      })
    );
    const call = async (name: string, args: Record<string, unknown> = {}) => {
      const result = await agent.callTool({ name, arguments: args });
      const [first] = result.content as Array<{ text: string }>;
      return { text: first?.text ?? '', isError: result.isError === true };
    };

    expect((await call('dripnex_status')).text).toContain('noteCount: 1');

    const refused = await call('dripnex_create_note', { content: '# Written by an agent' });
    expect(refused.isError).toBe(true);
    expect(refused.text).toContain('Allow writes');

    await window.evaluate(() =>
      (globalThis as unknown as Bridge).dripnex.localServer.setWrites(true)
    );
    const created = await call('dripnex_create_note', { content: '# Written by an agent' });
    expect(created.isError, created.text).toBe(false);
    expect((await call('dripnex_search_notes', { query: 'agent' })).text).toContain(
      'Written by an agent'
    );
  } finally {
    await agent.close();
    await cleanup();
  }
});

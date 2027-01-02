import { join } from 'node:path';
import { app } from 'electron';

export interface McpLaunchSpec {
  command: string;
  args: string[];
  env: Record<string, string>;
}

/**
 * How an agent starts the MCP server that ships with this app. It runs on the
 * app's own binary, so the user needs neither Node nor a checkout of the repo.
 */
export function resolveMcpLaunch(): McpLaunchSpec {
  return {
    command: process.execPath,
    args: [join(app.getAppPath(), 'out/main/mcpServer.js')],
    env: { ELECTRON_RUN_AS_NODE: '1' },
  };
}

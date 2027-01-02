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
 *
 * Null in an AppImage: it mounts in a new folder under /tmp on every start. A
 * saved command would outlive that folder, and any local user could recreate
 * the path and have the agent run their file.
 */
export function resolveMcpLaunch(env: NodeJS.ProcessEnv = process.env): McpLaunchSpec | null {
  if (env.APPIMAGE) return null;
  return {
    command: process.execPath,
    args: [join(app.getAppPath(), 'out/main/mcpServer.js')],
    env: { ELECTRON_RUN_AS_NODE: '1' },
  };
}

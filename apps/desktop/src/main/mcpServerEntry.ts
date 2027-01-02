/**
 * The MCP server, built next to the main process so it ships inside the app.
 * Agents start it with the app's own binary in Node mode: see services/mcpLaunch.ts.
 */
import '@dripnex/mcp-server';

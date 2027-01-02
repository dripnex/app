import { describe, expect, it, vi } from 'vitest';
import { resolveMcpLaunch } from '../mcpLaunch';

vi.mock('electron', () => ({ app: { getAppPath: () => '/opt/Dripnex/resources/app.asar' } }));

describe('resolveMcpLaunch', () => {
  it('runs the bundled server on the app binary in Node mode', () => {
    expect(resolveMcpLaunch({})).toEqual({
      command: process.execPath,
      args: ['/opt/Dripnex/resources/app.asar/out/main/mcpServer.js'],
      env: { ELECTRON_RUN_AS_NODE: '1' },
    });
  });

  it('offers no command from an AppImage, whose path under /tmp does not last', () => {
    expect(resolveMcpLaunch({ APPIMAGE: '/home/ana/Dripnex.AppImage' })).toBeNull();
  });
});

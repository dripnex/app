import { appCommands } from '@dripnex/command-registry/definitions';
import { NOW_BOARD_ENABLED } from '../data/nowBoard';

/** App commands this build offers. Registration and Settings both read this list. */
export const availableAppCommands = appCommands.filter(
  def => def.id !== 'app:open-now-board' || NOW_BOARD_ENABLED
);

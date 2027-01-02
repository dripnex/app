import nowBoardMarkdown from './nowBoard.md?raw';

/** The board is this project's own planning note, so only development builds offer it. */
export const NOW_BOARD_ENABLED = import.meta.env.DEV;
export const NOW_BOARD_ID = 'dripnex-now';
export const NOW_BOARD_NOTEBOOK_ID = 'inbox';
export const NOW_BOARD_TAGS = ['now', 'roadmap', 'debt'] as const;
export const NOW_BOARD_CONTENT = nowBoardMarkdown;

import type { StartupProblemInfo } from '../../../shared/startupProblem';

/** Say only what is known: Dripnex does not delete notes, but it did not read them either. */
export function startupCopy(problem: StartupProblemInfo): { title: string; body: string } {
  if (problem.libraryOpen) {
    return {
      title: 'Dripnex didn’t start',
      body: 'Your notes opened, but another part of the app failed. Nothing was deleted. Your notes are in this file:',
    };
  }
  if (problem.libraryExists) {
    return {
      title: 'Your notes didn’t open',
      body: 'Dripnex could not read the file they are in. It did not delete anything. Before you change this file, make a copy of it:',
    };
  }
  return {
    title: 'Dripnex couldn’t create its notes file',
    body: problem.libraryPath
      ? 'Check that the disk has space and that you can write to this folder. The file goes here:'
      : 'Check that the disk has space and that you can write to your user folder.',
  };
}

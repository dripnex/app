export interface StartupProblemInfo {
  /** The error as the system reported it. */
  detail: string;
  libraryPath: string | null;
  libraryExists: boolean;
  /** False when the notes themselves could not be opened. */
  libraryOpen: boolean;
}

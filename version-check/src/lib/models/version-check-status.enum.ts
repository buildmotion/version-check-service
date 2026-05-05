/**
 * Represents the current status of version checking.
 */
export enum VersionCheckStatus {
  /**
   * Version checking has not started yet
   */
  IDLE = 'IDLE',

  /**
   * Currently checking for version updates
   */
  CHECKING = 'CHECKING',

  /**
   * Client version matches server version
   */
  UP_TO_DATE = 'UP_TO_DATE',

  /**
   * Version mismatch detected - update available
   */
  MISMATCH = 'MISMATCH',

  /**
   * Error occurred during version check
   */
  ERROR = 'ERROR',

  /**
   * Version checking is disabled
   */
  DISABLED = 'DISABLED',
}

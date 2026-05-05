import { VersionInfo } from './version-info.model';
import { VersionCheckStatus } from './version-check-status.enum';

/**
 * Result of a version check operation.
 */
export interface VersionCheckResult {
  /**
   * Current status after the check
   */
  status: VersionCheckStatus;

  /**
   * Whether a version mismatch was detected
   */
  mismatch: boolean;

  /**
   * The version currently running in the client
   */
  currentVersion: VersionInfo | null;

  /**
   * The latest version available on the server
   */
  latestVersion: VersionInfo | null;

  /**
   * When the check was performed
   */
  timestamp: Date;

  /**
   * Error message if check failed
   */
  error?: string;
}

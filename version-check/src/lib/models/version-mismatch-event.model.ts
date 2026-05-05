import { VersionInfo } from './version-info.model';

/**
 * Event emitted when a version mismatch is detected.
 * Provides both current and latest version information.
 */
export interface VersionMismatchEvent {
  /**
   * The version currently running in the client
   */
  currentVersion: VersionInfo;

  /**
   * The latest version available on the server
   */
  latestVersion: VersionInfo;

  /**
   * When the mismatch was detected
   */
  timestamp: Date;

  /**
   * How the mismatch was detected
   */
  source: 'polling' | 'service-worker' | 'manual' | 'focus' | 'route-change';
}

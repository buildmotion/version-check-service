import { VersionInfo } from '../models/version-info.model';
import { VersionComparisonResult } from '../models/version-comparison-result.enum';

/**
 * Strategy interface for comparing version information.
 * Implement this to create custom version comparison logic.
 */
export interface VersionComparisonStrategy {
  /**
   * Compare two version objects and determine if they differ.
   * @param current The current client version
   * @param latest The latest server version
   * @returns Comparison result indicating if versions match
   */
  compare(current: VersionInfo, latest: VersionInfo): VersionComparisonResult;
}

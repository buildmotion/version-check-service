/**
 * Result of comparing two versions.
 */
export enum VersionComparisonResult {
  /**
   * Versions are identical
   */
  SAME = 'SAME',

  /**
   * Versions are different - update available
   */
  DIFFERENT = 'DIFFERENT',

  /**
   * Cannot determine if versions match (insufficient data)
   */
  UNKNOWN = 'UNKNOWN',
}

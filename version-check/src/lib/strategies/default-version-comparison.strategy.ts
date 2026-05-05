import { VersionInfo } from '../models/version-info.model';
import { VersionComparisonResult } from '../models/version-comparison-result.enum';
import { VersionComparisonStrategy } from './version-comparison-strategy.interface';

/**
 * Default version comparison strategy that compares version strings using simple string equality.
 * 
 * ## Overview
 * 
 * This is the simplest version comparison strategy that performs direct string equality comparison
 * on the version field. It works with any version format: semantic versioning (e.g., "1.2.3"),
 * git hashes (e.g., "a1b2c3d4"), timestamps, or custom version identifiers.
 * 
 * ## When to Use
 * 
 * Use this strategy when:
 * - You have a simple versioning scheme where exact string match indicates identical versions
 * - You use semantic versioning (semver) without version range comparisons
 * - You want a straightforward, predictable comparison without special logic
 * - Your version.json contains a simple version string that changes with each deployment
 * 
 * ## Limitations
 * 
 * - **No semantic version parsing**: "1.2.3" and "1.2.03" are considered different (string comparison)
 * - **No range comparisons**: Cannot determine if "1.2.3" is newer than "1.2.2"
 * - **Case sensitive**: "v1.0.0" and "V1.0.0" are considered different
 * - **No fallback fields**: Only compares the version string, ignores gitHash, buildNumber, etc.
 * 
 * ## Best Practices
 * 
 * 1. **Consistent format**: Use the same version format across all deployments
 * 2. **Unique versions**: Ensure each deployment has a unique version string
 * 3. **No manual editing**: Generate version strings automatically in CI/CD
 * 4. **Consider alternatives**: Use GitHashComparisonStrategy or BuildNumberComparisonStrategy
 *    if you need more robust comparison logic
 * 
 * ## Usage Example
 * 
 * ```typescript
 * // In your CI/CD pipeline, generate version.json:
 * {
 *   "version": "1.2.3",  // Simple semantic version
 *   "buildTimestamp": "2024-01-15T10:30:00Z"
 * }
 * 
 * // Configure the version check service:
 * provideVersionCheck({
 *   comparisonStrategy: new DefaultVersionComparisonStrategy(),
 *   versionEndpoint: '/version.json'
 * });
 * 
 * // The strategy will detect a mismatch when version changes from "1.2.3" to "1.2.4"
 * ```
 * 
 * ## Version Format Examples
 * 
 * This strategy works with any version format:
 * - Semantic versioning: "1.2.3", "2.0.0-beta.1"
 * - Date-based: "2024.01.15", "20240115.1030"
 * - Build numbers: "456", "build-456"
 * - Git hashes: "a1b2c3d4e5f6" (short hash)
 * - Custom: "release-january-2024", "prod-v1"
 * 
 * @see GitHashComparisonStrategy for git commit hash based comparison with fallback
 * @see BuildNumberComparisonStrategy for numeric build number comparison with fallback
 */
export class DefaultVersionComparisonStrategy implements VersionComparisonStrategy {
  /**
   * Compares two version objects based on their version string using exact string equality.
   * 
   * @param current - The current client version information
   * @param latest - The latest server version information
   * @returns SAME if version strings match exactly, DIFFERENT if they differ, UNKNOWN if version is missing
   * 
   * @example
   * ```typescript
   * const strategy = new DefaultVersionComparisonStrategy();
   * const current = { version: '1.0.0' };
   * const latest = { version: '1.0.1' };
   * const result = strategy.compare(current, latest); // Returns DIFFERENT
   * ```
   */
  compare(current: VersionInfo, latest: VersionInfo): VersionComparisonResult {
    if (!current || !latest) {
      return VersionComparisonResult.UNKNOWN;
    }

    if (!current.version || !latest.version) {
      return VersionComparisonResult.UNKNOWN;
    }

    return current.version === latest.version
      ? VersionComparisonResult.SAME
      : VersionComparisonResult.DIFFERENT;
  }
}

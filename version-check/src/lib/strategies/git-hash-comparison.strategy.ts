import { VersionInfo } from '../models/version-info.model';
import { VersionComparisonResult } from '../models/version-comparison-result.enum';
import { VersionComparisonStrategy } from './version-comparison-strategy.interface';

/**
 * Git hash comparison strategy that compares git commit hashes to detect version changes.
 * 
 * ## What is a Git Commit Hash?
 * 
 * A git commit hash is a cryptographic hash (SHA-1 or SHA-256) that uniquely identifies a specific
 * Git commit object. The hash is computed from:
 * - The tree object (snapshot of file contents at that commit)
 * - Parent commit(s)
 * - Author name/email and timestamp
 * - Committer name/email and timestamp
 * - The commit message
 * 
 * ## Uniqueness and Collision Risk
 * 
 * - **Practical uniqueness**: A full commit hash (40-hex for SHA-1, 64-hex for SHA-256) is effectively
 *   unique for everyday use. Collisions are astronomically unlikely in ordinary repositories.
 * - **Short hashes**: 7-character short hashes are convenient for display but can collide in large repos.
 *   This strategy works with both full and short hashes, but full hashes are recommended for reliability.
 * - **Reproducible**: The same commit object (exact same tree + metadata) will always produce the same
 *   hash across all systems.
 * 
 * ## What Git Hash Does NOT Represent
 * 
 * **Important**: The git hash identifies the source code commit, NOT the built artifact:
 * - It is NOT a build-time or artifact hash
 * - Building the same commit in different environments (OS, toolchain, timestamp injection) can produce
 *   different binary artifacts even though the commit hash is identical
 * - It does NOT capture runtime configuration, build-time environment variables, or packaging differences
 * - Non-deterministic builds from the same commit may produce different artifacts
 * 
 * ## Best Practices for Multi-Environment Builds
 * 
 * 1. **Use full commit hashes**: Prefer full 40/64-character hashes over short hashes to avoid collisions
 * 2. **Inject hash at build time**: Obtain the hash from CI/CD environment variables or git commands:
 *    - GitHub Actions: `process.env.GITHUB_SHA`
 *    - GitLab CI: `process.env.CI_COMMIT_SHA`
 *    - Jenkins: `process.env.GIT_COMMIT`
 *    - Git command: `git rev-parse HEAD`
 * 3. **Fallback strategy**: This strategy falls back to semantic version comparison when git hash is unavailable
 * 4. **Artifact verification**: For exact artifact identity (not just source identity), consider adding
 *    artifact SHA256 checksums to your version metadata
 * 5. **Reproducible builds**: Pin toolchain versions and dependencies for deterministic builds
 * 
 * ## Operational Considerations
 * 
 * - **Shallow clones**: Git hash may be unavailable in shallow clones unless CI fetches sufficient history
 * - **Rebased commits**: Same source changes may have different hashes after rebasing or cherry-picking
 * - **Forks**: Different repositories with identical file contents will have different commit hashes
 * 
 * ## Usage Example
 * 
 * ```typescript
 * // In your CI/CD pipeline, generate version.json with full commit hash:
 * {
 *   "version": "1.2.3",
 *   "gitHash": "a1b2c3d4e5f6789012345678901234567890abcd",  // Full 40-char SHA-1
 *   "buildTimestamp": "2024-01-15T10:30:00Z",
 *   "environment": "production"
 * }
 * 
 * // Configure the version check service:
 * provideVersionCheck({
 *   comparisonStrategy: new GitHashComparisonStrategy(),
 *   versionEndpoint: '/version.json'
 * });
 * ```
 * 
 * Falls back to version string comparison if git hash is not available.
 */
export class GitHashComparisonStrategy implements VersionComparisonStrategy {
  /**
   * Compares two version objects based on their git commit hash.
   * 
   * The comparison follows this hierarchy:
   * 1. If both versions have gitHash, compare the hashes
   * 2. If gitHash is missing, fall back to semantic version string comparison
   * 3. If neither is available, return UNKNOWN
   * 
   * @param current - The current client version information
   * @param latest - The latest server version information
   * @returns SAME if versions match, DIFFERENT if they differ, UNKNOWN if comparison cannot be made
   * 
   * @example
   * ```typescript
   * const strategy = new GitHashComparisonStrategy();
   * const current = { version: '1.0.0', gitHash: 'abc123' };
   * const latest = { version: '1.0.0', gitHash: 'def456' };
   * const result = strategy.compare(current, latest); // Returns DIFFERENT
   * ```
   */
  compare(current: VersionInfo, latest: VersionInfo): VersionComparisonResult {
    if (!current || !latest) {
      return VersionComparisonResult.UNKNOWN;
    }

    // Prefer git hash comparison if available (best indicator of exact source)
    if (current.gitHash && latest.gitHash) {
      return current.gitHash === latest.gitHash
        ? VersionComparisonResult.SAME
        : VersionComparisonResult.DIFFERENT;
    }

    // Fall back to version string comparison (semver or other version format)
    if (current.version && latest.version) {
      return current.version === latest.version
        ? VersionComparisonResult.SAME
        : VersionComparisonResult.DIFFERENT;
    }

    return VersionComparisonResult.UNKNOWN;
  }
}

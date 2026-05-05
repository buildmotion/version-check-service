import { VersionInfo } from '../models/version-info.model';
import { VersionComparisonResult } from '../models/version-comparison-result.enum';
import { VersionComparisonStrategy } from './version-comparison-strategy.interface';

/**
 * Build number comparison strategy that compares numeric build numbers from CI/CD pipelines.
 * 
 * ## Overview
 * 
 * This strategy compares versions based on their numeric build number, which is typically
 * auto-incremented by CI/CD systems (GitHub Actions, GitLab CI, Jenkins, Azure Pipelines).
 * It falls back to semantic version comparison if build numbers are not available.
 * 
 * ## When to Use
 * 
 * Use this strategy when:
 * - Your CI/CD pipeline generates auto-incrementing build numbers
 * - You want a simple, reliable way to detect new builds
 * - Build numbers are guaranteed to increment with each deployment
 * - You need to distinguish between builds from the same source commit
 * 
 * ## Advantages
 * 
 * - **Simple and reliable**: Build numbers are guaranteed unique and ordered
 * - **CI/CD native**: Most CI systems provide build numbers out of the box
 * - **Cross-commit detection**: Can detect rebuilds from the same commit (unlike git hash)
 * - **No collision risk**: Unlike short git hashes, build numbers are guaranteed unique
 * 
 * ## Limitations
 * 
 * - **Single pipeline only**: Build numbers only work within a single CI/CD pipeline
 * - **Reset on migration**: If you change CI systems, build numbers may reset
 * - **No source tracking**: Build number doesn't identify the exact source code
 * - **Requires CI integration**: Not suitable for manual or local builds
 * 
 * ## CI/CD Integration Examples
 * 
 * ### GitHub Actions
 * ```yaml
 * - name: Generate Version File
 *   run: |
 *     echo "{
 *       \"version\": \"1.2.3\",
 *       \"buildNumber\": ${{ github.run_number }},
 *       \"gitHash\": \"${{ github.sha }}\",
 *       \"buildTimestamp\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"
 *     }" > src/assets/version.json
 * ```
 * 
 * ### GitLab CI
 * ```yaml
 * generate-version:
 *   script:
 *     - |
 *       cat > src/assets/version.json << EOF
 *       {
 *         "version": "1.2.3",
 *         "buildNumber": ${CI_PIPELINE_IID},
 *         "gitHash": "${CI_COMMIT_SHA}",
 *         "buildTimestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
 *       }
 *       EOF
 * ```
 * 
 * ### Jenkins
 * ```groovy
 * script {
 *   def versionJson = """
 *   {
 *     "version": "1.2.3",
 *     "buildNumber": ${env.BUILD_NUMBER},
 *     "gitHash": "${env.GIT_COMMIT}",
 *     "buildTimestamp": "${new Date().format('yyyy-MM-dd\'T\'HH:mm:ss\'Z\'')}"
 *   }
 *   """
 *   writeFile file: 'src/assets/version.json', text: versionJson
 * }
 * ```
 * 
 * ### Azure Pipelines
 * ```yaml
 * - script: |
 *     echo {
 *       "version": "1.2.3",
 *       "buildNumber": $(Build.BuildNumber),
 *       "gitHash": "$(Build.SourceVersion)",
 *       "buildTimestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
 *     } > src/assets/version.json
 *   displayName: 'Generate Version File'
 * ```
 * 
 * ## Best Practices
 * 
 * 1. **Combine with git hash**: Include both buildNumber and gitHash for complete traceability
 * 2. **Use zero-based builds**: Handle build number 0 correctly (first build)
 * 3. **Fallback strategy**: This strategy falls back to version string if buildNumber is missing
 * 4. **Document CI system**: Note which CI system's build number you're using
 * 5. **Avoid manual overrides**: Don't manually set build numbers; let CI manage them
 * 
 * ## Usage Example
 * 
 * ```typescript
 * // In your CI/CD pipeline, generate version.json with build number:
 * {
 *   "version": "1.2.3",
 *   "buildNumber": 456,  // Auto-incremented by CI/CD
 *   "gitHash": "a1b2c3d4e5f6",
 *   "buildTimestamp": "2024-01-15T10:30:00Z"
 * }
 * 
 * // Configure the version check service:
 * provideVersionCheck({
 *   comparisonStrategy: new BuildNumberComparisonStrategy(),
 *   versionEndpoint: '/version.json'
 * });
 * 
 * // The strategy will detect a mismatch when buildNumber changes from 456 to 457
 * ```
 * 
 * Falls back to version string comparison if build number is not available.
 * 
 * @see GitHashComparisonStrategy for source code commit-based comparison
 * @see DefaultVersionComparisonStrategy for simple string-based comparison
 */
export class BuildNumberComparisonStrategy implements VersionComparisonStrategy {
  /**
   * Compares two version objects based on their build number.
   * 
   * The comparison follows this hierarchy:
   * 1. If both versions have buildNumber, compare the numbers
   * 2. If buildNumber is missing, fall back to semantic version string comparison
   * 3. If neither is available, return UNKNOWN
   * 
   * Note: Build number 0 is treated as a valid build number (useful for first builds).
   * 
   * @param current - The current client version information
   * @param latest - The latest server version information
   * @returns SAME if build numbers match, DIFFERENT if they differ, UNKNOWN if comparison cannot be made
   * 
   * @example
   * ```typescript
   * const strategy = new BuildNumberComparisonStrategy();
   * const current = { version: '1.0.0', buildNumber: 100 };
   * const latest = { version: '1.0.0', buildNumber: 101 };
   * const result = strategy.compare(current, latest); // Returns DIFFERENT
   * ```
   */
  compare(current: VersionInfo, latest: VersionInfo): VersionComparisonResult {
    if (!current || !latest) {
      return VersionComparisonResult.UNKNOWN;
    }

    // Prefer build number comparison if available (handles build number 0)
    if (
      current.buildNumber !== undefined &&
      latest.buildNumber !== undefined
    ) {
      return current.buildNumber === latest.buildNumber
        ? VersionComparisonResult.SAME
        : VersionComparisonResult.DIFFERENT;
    }

    // Fall back to version string comparison
    if (current.version && latest.version) {
      return current.version === latest.version
        ? VersionComparisonResult.SAME
        : VersionComparisonResult.DIFFERENT;
    }

    return VersionComparisonResult.UNKNOWN;
  }
}

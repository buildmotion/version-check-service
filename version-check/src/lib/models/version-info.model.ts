/**
 * Represents version metadata for an application.
 * Used to compare client and server versions to detect mismatches.
 * 
 * ## Recommended Metadata Fields
 * 
 * For robust version checking across development/production builds, include:
 * 1. **version** (required): Semantic version for human readability
 * 2. **gitHash** (recommended): Full commit SHA for exact source identification
 * 3. **buildNumber** (optional): CI/CD build number for cross-environment tracking
 * 4. **buildTimestamp** (optional): ISO timestamp for temporal context
 * 5. **artifactSha256** (optional): Content checksum for exact artifact verification
 * 
 * ## Example Version Metadata
 * 
 * ```json
 * {
 *   "version": "1.2.3",
 *   "gitHash": "a1b2c3d4e5f6789012345678901234567890abcd",
 *   "buildNumber": 456,
 *   "buildTimestamp": "2024-01-15T10:30:00Z",
 *   "environment": "production",
 *   "metadata": {
 *     "artifactSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
 *     "builtBy": "GitHub Actions",
 *     "branch": "main",
 *     "commitMessage": "Fix: Updated user authentication"
 *   }
 * }
 * ```
 */
export interface VersionInfo {
  /**
   * Version string (e.g., "1.2.3", "v2.0.0", or git commit hash)
   * 
   * This is the primary user-facing version identifier. Use semantic versioning
   * for clarity and consistency. Required for all version comparison strategies.
   */
  version: string;

  /**
   * Build timestamp as ISO 8601 string
   * 
   * Example: "2024-01-15T10:30:00Z"
   * 
   * Useful for temporal context but not recommended as the primary comparison field
   * due to non-deterministic build environments.
   */
  buildTimestamp?: string;

  /**
   * Build number from CI/CD pipeline
   * 
   * Auto-incremented numeric identifier from your CI/CD system:
   * - GitHub Actions: `github.run_number`
   * - GitLab CI: `CI_PIPELINE_IID`
   * - Jenkins: `BUILD_NUMBER`
   * - Azure Pipelines: `Build.BuildNumber`
   * 
   * Useful for distinguishing rebuilds from the same commit. Used by BuildNumberComparisonStrategy.
   */
  buildNumber?: number;

  /**
   * Git commit hash (short or full SHA)
   * 
   * **Recommended**: Use full 40-character SHA-1 or 64-character SHA-256 hash for uniqueness.
   * Short hashes (7 characters) may collide in large repositories.
   * 
   * ## How to Obtain Git Hash
   * 
   * **From CI/CD environment variables (recommended)**:
   * - GitHub Actions: `process.env.GITHUB_SHA`
   * - GitLab CI: `process.env.CI_COMMIT_SHA`
   * - Jenkins: `process.env.GIT_COMMIT`
   * - Azure Pipelines: `Build.SourceVersion`
   * 
   * **From git command**:
   * - Full hash: `git rev-parse HEAD`
   * - Short hash: `git rev-parse --short HEAD`
   * - Descriptive: `git describe --tags --always`
   * 
   * ## What Git Hash Represents
   * 
   * The git hash identifies the exact source code commit, including:
   * - File contents (tree object)
   * - Parent commits
   * - Author and committer metadata
   * - Commit message
   * 
   * ## What Git Hash Does NOT Represent
   * 
   * ⚠️ **Important**: The git hash does NOT guarantee identical build artifacts:
   * - Different build environments (OS, toolchain) may produce different binaries
   * - Non-deterministic builds may vary even from the same commit
   * - Build-time environment variables are not captured
   * - Timestamp injection can cause differences
   * 
   * ## Best Practices
   * 
   * 1. **Use full hash**: Prefer full 40/64-character hashes over short hashes
   * 2. **Inject at build time**: Use CI environment variables rather than git commands
   * 3. **Combine with artifact hash**: For exact artifact verification, add `artifactSha256` to metadata
   * 4. **Ensure availability**: Configure CI to fetch commits in shallow clones
   * 5. **Handle missing values**: Comparison strategies fall back to version string when gitHash is unavailable
   * 
   * Used by GitHashComparisonStrategy for source-level version detection.
   * 
   * @see https://git-scm.com/book/en/v2/Git-Internals-Git-Objects
   */
  gitHash?: string;

  /**
   * Deployment environment (production, staging, development, etc.)
   * 
   * Useful for context but not typically used for version comparison.
   */
  environment?: string;

  /**
   * Custom metadata for application-specific needs
   * 
   * ## Recommended Additional Fields
   * 
   * - **artifactSha256**: SHA256 checksum of the built artifact for exact verification
   * - **builtBy**: CI system name or job identifier
   * - **branch**: Git branch name
   * - **commitMessage**: Commit message (first line)
   * - **imageDigest**: Docker image digest (for containerized apps)
   * 
   * Example:
   * ```typescript
   * metadata: {
   *   artifactSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
   *   builtBy: 'github-actions',
   *   branch: 'main',
   *   commitMessage: 'Fix: Updated authentication logic',
   *   imageDigest: 'sha256:abcd1234...'
   * }
   * ```
   */
  metadata?: Record<string, any>;
}

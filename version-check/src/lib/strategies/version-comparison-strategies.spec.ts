import { DefaultVersionComparisonStrategy } from './default-version-comparison.strategy';
import { GitHashComparisonStrategy } from './git-hash-comparison.strategy';
import { BuildNumberComparisonStrategy } from './build-number-comparison.strategy';
import { VersionComparisonResult } from '../models/version-comparison-result.enum';
import { VersionInfo } from '../models/version-info.model';

describe('Version Comparison Strategies', () => {
  describe('DefaultVersionComparisonStrategy', () => {
    let strategy: DefaultVersionComparisonStrategy;

    beforeEach(() => {
      strategy = new DefaultVersionComparisonStrategy();
    });

    it('should return SAME for identical version strings', () => {
      const v1: VersionInfo = { version: '1.0.0' };
      const v2: VersionInfo = { version: '1.0.0' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.SAME);
    });

    it('should return DIFFERENT for different version strings', () => {
      const v1: VersionInfo = { version: '1.0.0' };
      const v2: VersionInfo = { version: '1.0.1' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.DIFFERENT);
    });

    it('should return UNKNOWN when current version is null', () => {
      const v2: VersionInfo = { version: '1.0.0' };

      expect(strategy.compare(null as any, v2)).toBe(VersionComparisonResult.UNKNOWN);
    });

    it('should return UNKNOWN when latest version is null', () => {
      const v1: VersionInfo = { version: '1.0.0' };

      expect(strategy.compare(v1, null as any)).toBe(VersionComparisonResult.UNKNOWN);
    });

    it('should return UNKNOWN when version string is missing', () => {
      const v1: VersionInfo = { version: '' };
      const v2: VersionInfo = { version: '1.0.0' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.UNKNOWN);
    });
  });

  describe('GitHashComparisonStrategy', () => {
    let strategy: GitHashComparisonStrategy;

    beforeEach(() => {
      strategy = new GitHashComparisonStrategy();
    });

    it('should return SAME for identical git hashes', () => {
      const v1: VersionInfo = { version: '1.0.0', gitHash: 'abc123' };
      const v2: VersionInfo = { version: '1.0.0', gitHash: 'abc123' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.SAME);
    });

    it('should return DIFFERENT for different git hashes', () => {
      const v1: VersionInfo = { version: '1.0.0', gitHash: 'abc123' };
      const v2: VersionInfo = { version: '1.0.0', gitHash: 'def456' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.DIFFERENT);
    });

    it('should fall back to version comparison when git hash is missing', () => {
      const v1: VersionInfo = { version: '1.0.0' };
      const v2: VersionInfo = { version: '1.0.1' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.DIFFERENT);
    });

    it('should return SAME when versions match and git hash is missing', () => {
      const v1: VersionInfo = { version: '1.0.0' };
      const v2: VersionInfo = { version: '1.0.0' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.SAME);
    });

    it('should return UNKNOWN when both git hash and version are missing', () => {
      const v1: VersionInfo = { version: '' };
      const v2: VersionInfo = { version: '' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.UNKNOWN);
    });
  });

  describe('BuildNumberComparisonStrategy', () => {
    let strategy: BuildNumberComparisonStrategy;

    beforeEach(() => {
      strategy = new BuildNumberComparisonStrategy();
    });

    it('should return SAME for identical build numbers', () => {
      const v1: VersionInfo = { version: '1.0.0', buildNumber: 100 };
      const v2: VersionInfo = { version: '1.0.0', buildNumber: 100 };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.SAME);
    });

    it('should return DIFFERENT for different build numbers', () => {
      const v1: VersionInfo = { version: '1.0.0', buildNumber: 100 };
      const v2: VersionInfo = { version: '1.0.0', buildNumber: 101 };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.DIFFERENT);
    });

    it('should fall back to version comparison when build number is missing', () => {
      const v1: VersionInfo = { version: '1.0.0' };
      const v2: VersionInfo = { version: '1.0.1' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.DIFFERENT);
    });

    it('should return SAME when versions match and build number is missing', () => {
      const v1: VersionInfo = { version: '1.0.0' };
      const v2: VersionInfo = { version: '1.0.0' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.SAME);
    });

    it('should handle build number 0', () => {
      const v1: VersionInfo = { version: '1.0.0', buildNumber: 0 };
      const v2: VersionInfo = { version: '1.0.0', buildNumber: 0 };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.SAME);
    });

    it('should return UNKNOWN when both build number and version are missing', () => {
      const v1: VersionInfo = { version: '' };
      const v2: VersionInfo = { version: '' };

      expect(strategy.compare(v1, v2)).toBe(VersionComparisonResult.UNKNOWN);
    });
  });
});

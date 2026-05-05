import { UpdatePromptOptions } from '../models/update-prompt-options.model';
import { VersionComparisonStrategy } from '../strategies/version-comparison-strategy.interface';
import { DefaultVersionComparisonStrategy } from '../strategies/default-version-comparison.strategy';

/**
 * Configuration options for the VersionCheckService.
 */
export interface VersionCheckConfig {
  // Detection settings
  /**
   * Enable or disable version checking
   * @default true
   */
  enabled?: boolean;

  /**
   * Polling interval in milliseconds
   * @default 60000 (1 minute)
   */
  checkInterval?: number;

  /**
   * URL endpoint for version information
   * @default '/version.json'
   */
  versionEndpoint?: string;

  /**
   * Current application version info (if not fetched from endpoint)
   */
  currentVersion?: {
    version: string;
    buildTimestamp?: string;
    buildNumber?: number;
    gitHash?: string;
    environment?: string;
  };

  // Detection strategies
  /**
   * Enable polling-based detection
   * @default true
   */
  usePolling?: boolean;

  /**
   * Enable Angular service worker detection (for PWAs)
   * @default false
   */
  useServiceWorker?: boolean;

  /**
   * Check for updates when window gains focus
   * @default true
   */
  checkOnFocus?: boolean;

  /**
   * Check for updates on route navigation
   * @default false
   */
  checkOnRouteChange?: boolean;

  // Version comparison
  /**
   * Strategy for comparing versions
   * @default DefaultVersionComparisonStrategy
   */
  comparisonStrategy?: VersionComparisonStrategy;

  // Integration
  /**
   * Enable logging of version check events
   * @default true
   */
  enableLogging?: boolean;

  /**
   * Enable user notifications on mismatch
   * @default true
   */
  enableNotifications?: boolean;

  /**
   * Automatically prompt user to refresh on mismatch
   * @default false
   */
  autoPromptUser?: boolean;

  // User experience
  /**
   * Options for update prompts
   */
  promptOptions?: UpdatePromptOptions;

  /**
   * Maximum number of retry attempts on failed checks
   * @default 3
   */
  maxRetryAttempts?: number;

  /**
   * Delay between retry attempts in milliseconds
   * @default 5000 (5 seconds)
   */
  retryDelayMs?: number;
}

/**
 * Default configuration for VersionCheckService
 */
export const DEFAULT_VERSION_CHECK_CONFIG: Required<VersionCheckConfig> = {
  enabled: true,
  checkInterval: 60000, // 1 minute
  versionEndpoint: '/version.json',
  currentVersion: {
    version: '0.0.0',
  },
  usePolling: true,
  useServiceWorker: false,
  checkOnFocus: true,
  checkOnRouteChange: false,
  comparisonStrategy: new DefaultVersionComparisonStrategy(),
  enableLogging: true,
  enableNotifications: true,
  autoPromptUser: false,
  promptOptions: {
    title: 'Update Available',
    message:
      'A new version of the application is available. Please refresh to get the latest features and fixes.',
    confirmButtonText: 'Refresh Now',
    cancelButtonText: 'Later',
    autoReloadOnConfirm: true,
    dismissible: true,
    severity: 'info',
  },
  maxRetryAttempts: 3,
  retryDelayMs: 5000,
};

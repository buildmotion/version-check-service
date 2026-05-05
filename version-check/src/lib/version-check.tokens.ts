import { InjectionToken } from '@angular/core';
import { VersionCheckConfig } from './config/version-check.config';

/**
 * Injection token for VersionCheckConfig
 */
export const VERSION_CHECK_CONFIG = new InjectionToken<VersionCheckConfig>(
  'VERSION_CHECK_CONFIG'
);

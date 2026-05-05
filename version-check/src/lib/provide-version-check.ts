import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { VersionCheckConfig } from './config/version-check.config';
import { VERSION_CHECK_CONFIG } from './version-check.tokens';
import { VersionCheckService } from './version-check.service';

/**
 * Provides the VersionCheckService with configuration.
 * Use this in your application's providers array.
 *
 * @param config Configuration options for version checking
 * @returns Environment providers for the version check service
 *
 * @example
 * ```typescript
 * export const appConfig: ApplicationConfig = {
 *   providers: [
 *     provideVersionCheck({
 *       enabled: true,
 *       checkInterval: 60000,
 *       versionEndpoint: '/version.json'
 *     })
 *   ]
 * };
 * ```
 */
export function provideVersionCheck(
  config?: VersionCheckConfig
): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: VERSION_CHECK_CONFIG,
      useValue: config || {},
    },
    VersionCheckService,
  ]);
}

import {
  Injectable,
  inject,
  signal,
  computed,
  Signal,
  OnDestroy,
  DestroyRef,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, NavigationEnd } from '@angular/router';
import {
  Observable,
  ReplaySubject,
  Subject,
  interval,
  fromEvent,
  of,
  throwError,
} from 'rxjs';
import {
  map,
  catchError,
  filter,
  switchMap,
  retry,
  takeUntil,
} from 'rxjs/operators';
import { Guid } from 'guid-typescript';

import { VersionInfo } from './models/version-info.model';
import { VersionCheckStatus } from './models/version-check-status.enum';
import { VersionCheckResult } from './models/version-check-result.model';
import { VersionMismatchEvent } from './models/version-mismatch-event.model';
import { VersionComparisonResult } from './models/version-comparison-result.enum';
import {
  VersionCheckConfig,
  DEFAULT_VERSION_CHECK_CONFIG,
} from './config/version-check.config';
import { VERSION_CHECK_CONFIG } from './version-check.tokens';

// Type-safe interface for SwUpdate (optional dependency)
interface SwUpdateLike {
  isEnabled: boolean;
  versionUpdates: Observable<{ type: string; [key: string]: any }>;
}

/**
 * Service interface for version checking functionality.
 */
export interface IVersionCheckService {
  // Observable API
  versionStatus$: Observable<VersionCheckStatus>;
  versionMismatch$: Observable<VersionMismatchEvent>;

  // Signal API (modern)
  currentVersion: Signal<VersionInfo | null>;
  latestVersion: Signal<VersionInfo | null>;
  versionStatus: Signal<VersionCheckStatus>;
  hasMismatch: Signal<boolean>;

  // Methods
  checkVersion(): Observable<VersionCheckResult>;
  startPolling(intervalMs?: number): void;
  stopPolling(): void;
  configure(config: Partial<VersionCheckConfig>): void;
}

/**
 * Angular service for detecting application version mismatches.
 * Monitors for new deployments and enables applications to prompt users to refresh.
 *
 * @example
 * ```typescript
 * constructor(private versionCheck: VersionCheckService) {
 *   this.versionCheck.startPolling();
 *   this.versionCheck.versionMismatch$.subscribe(event => {
 *     console.log('New version available!', event);
 *   });
 * }
 * ```
 */
@Injectable({
  providedIn: 'root',
})
export class VersionCheckService implements IVersionCheckService, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router, { optional: true });
  private swUpdate: SwUpdateLike | null = null;
  private readonly destroyRef = inject(DestroyRef, { optional: true });
  private readonly config = inject(VERSION_CHECK_CONFIG, { optional: true });

  private readonly destroy$ = new Subject<void>();
  private pollingSubscription: any = null;

  // Internal state
  private readonly _currentVersion = signal<VersionInfo | null>(null);
  private readonly _latestVersion = signal<VersionInfo | null>(null);
  private readonly _versionStatus = signal<VersionCheckStatus>(
    VersionCheckStatus.IDLE
  );

  // Subjects for Observable API
  private readonly versionStatusSubject$ = new ReplaySubject<VersionCheckStatus>(1);
  private readonly versionMismatchSubject$ = new ReplaySubject<VersionMismatchEvent>(1);

  // Configuration
  private _config: Required<VersionCheckConfig>;

  // Service metadata
  readonly serviceName = 'VersionCheckService';
  readonly id: Guid = Guid.create();

  // Observable API
  readonly versionStatus$: Observable<VersionCheckStatus> =
    this.versionStatusSubject$.asObservable();
  readonly versionMismatch$: Observable<VersionMismatchEvent> =
    this.versionMismatchSubject$.asObservable();

  // Signal API
  readonly currentVersion: Signal<VersionInfo | null> = this._currentVersion.asReadonly();
  readonly latestVersion: Signal<VersionInfo | null> = this._latestVersion.asReadonly();
  readonly versionStatus: Signal<VersionCheckStatus> = this._versionStatus.asReadonly();
  readonly hasMismatch: Signal<boolean> = computed(
    () => this._versionStatus() === VersionCheckStatus.MISMATCH
  );

  constructor() {
    // Merge provided config with defaults
    this._config = {
      ...DEFAULT_VERSION_CHECK_CONFIG,
      ...(this.config || {}),
    };

    // Try to inject SwUpdate if available (optional dependency)
    try {
      const injectedSwUpdate = inject('SwUpdate' as any, { optional: true }) as SwUpdateLike;
      if (injectedSwUpdate) {
        this.swUpdate = injectedSwUpdate;
      }
    } catch (e) {
      // SwUpdate not available, which is fine
    }

    // Set initial current version
    if (this._config.currentVersion) {
      this._currentVersion.set(this._config.currentVersion as VersionInfo);
    }

    // Initialize status
    if (!this._config.enabled) {
      this.updateStatus(VersionCheckStatus.DISABLED);
    }

    // Setup lifecycle cleanup
    if (this.destroyRef) {
      this.destroyRef.onDestroy(() => this.ngOnDestroy());
    }

    // Auto-start if enabled
    if (this._config.enabled) {
      this.initializeVersionChecking();
    }
  }

  ngOnDestroy(): void {
    this.stopPolling();
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Configure the service with new options.
   * @param config Partial configuration to merge with existing config
   */
  configure(config: Partial<VersionCheckConfig>): void {
    this._config = {
      ...this._config,
      ...config,
    };

    // Restart polling if interval changed
    if (config.checkInterval && this.pollingSubscription) {
      this.stopPolling();
      this.startPolling(config.checkInterval);
    }

    // Update status if enabled state changed
    if (config.enabled === false) {
      this.updateStatus(VersionCheckStatus.DISABLED);
      this.stopPolling();
    } else if (config.enabled === true && this._versionStatus() === VersionCheckStatus.DISABLED) {
      this.updateStatus(VersionCheckStatus.IDLE);
      this.initializeVersionChecking();
    }
  }

  /**
   * Manually check for version updates.
   * @returns Observable of the check result
   */
  checkVersion(): Observable<VersionCheckResult> {
    if (!this._config.enabled) {
      return of(this.createResult(VersionCheckStatus.DISABLED));
    }

    this.updateStatus(VersionCheckStatus.CHECKING);

    return this.fetchVersionInfo().pipe(
      map((latestVersion) => {
        this._latestVersion.set(latestVersion);
        return this.compareVersions(latestVersion, 'manual');
      }),
      retry({
        count: this._config.maxRetryAttempts,
        delay: this._config.retryDelayMs,
      }),
      catchError((error) => {
        this.updateStatus(VersionCheckStatus.ERROR);
        return of(
          this.createResult(VersionCheckStatus.ERROR, error.message || 'Unknown error')
        );
      }),
      takeUntil(this.destroy$)
    );
  }

  /**
   * Start polling for version updates at the configured interval.
   * @param intervalMs Optional custom interval in milliseconds
   */
  startPolling(intervalMs?: number): void {
    if (!this._config.enabled || !this._config.usePolling) {
      return;
    }

    this.stopPolling(); // Stop any existing polling

    const pollInterval = intervalMs || this._config.checkInterval;

    this.pollingSubscription = interval(pollInterval)
      .pipe(
        switchMap(() => this.checkVersion()),
        takeUntil(this.destroy$)
      )
      .subscribe();

    // Perform initial check
    this.checkVersion().subscribe();
  }

  /**
   * Stop polling for version updates.
   */
  stopPolling(): void {
    if (this.pollingSubscription) {
      this.pollingSubscription.unsubscribe();
      this.pollingSubscription = null;
    }
  }

  /**
   * Initialize version checking based on configuration.
   */
  private initializeVersionChecking(): void {
    // Start polling if enabled
    if (this._config.usePolling) {
      this.startPolling();
    }

    // Setup service worker updates if available and enabled
    if (this._config.useServiceWorker && this.swUpdate?.isEnabled) {
      this.setupServiceWorkerChecks();
    }

    // Setup window focus checks if enabled
    if (this._config.checkOnFocus) {
      this.setupFocusChecks();
    }

    // Setup route change checks if enabled and router available
    if (this._config.checkOnRouteChange && this.router) {
      this.setupRouteChecks();
    }
  }

  /**
   * Setup service worker update detection.
   */
  private setupServiceWorkerChecks(): void {
    if (!this.swUpdate) return;

    this.swUpdate.versionUpdates
      .pipe(
        filter((event: any) => event.type === 'VERSION_READY'),
        switchMap(() => this.checkVersion()),
        takeUntil(this.destroy$)
      )
      .subscribe((result: VersionCheckResult) => {
        if (result.mismatch) {
          this.handleVersionMismatch(result, 'service-worker');
        }
      });
  }

  /**
   * Setup window focus event checks.
   */
  private setupFocusChecks(): void {
    fromEvent(window, 'focus')
      .pipe(
        switchMap(() => this.checkVersion()),
        takeUntil(this.destroy$)
      )
      .subscribe((result) => {
        if (result.mismatch) {
          this.handleVersionMismatch(result, 'focus');
        }
      });
  }

  /**
   * Setup route navigation checks.
   */
  private setupRouteChecks(): void {
    if (!this.router) return;

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        switchMap(() => this.checkVersion()),
        takeUntil(this.destroy$)
      )
      .subscribe((result) => {
        if (result.mismatch) {
          this.handleVersionMismatch(result, 'route-change');
        }
      });
  }

  /**
   * Fetch version information from the configured endpoint.
   */
  private fetchVersionInfo(): Observable<VersionInfo> {
    const url = this._config.versionEndpoint;
    const cacheBuster = `?t=${Date.now()}`; // Prevent caching

    return this.http.get<VersionInfo>(`${url}${cacheBuster}`).pipe(
      map((data) => this.normalizeVersionInfo(data)),
      catchError((error) => {
        console.error('Failed to fetch version info:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Normalize version information to ensure consistent structure.
   */
  private normalizeVersionInfo(data: any): VersionInfo {
    return {
      version: data.version || '0.0.0',
      buildTimestamp: data.buildTimestamp,
      buildNumber: data.buildNumber,
      gitHash: data.gitHash,
      environment: data.environment,
      metadata: data.metadata,
    };
  }

  /**
   * Compare current and latest versions.
   */
  private compareVersions(
    latestVersion: VersionInfo,
    source: VersionMismatchEvent['source']
  ): VersionCheckResult {
    const currentVersion = this._currentVersion();
    
    if (!currentVersion) {
      // Set the first fetched version as current
      this._currentVersion.set(latestVersion);
      this.updateStatus(VersionCheckStatus.UP_TO_DATE);
      return this.createResult(VersionCheckStatus.UP_TO_DATE);
    }

    const comparisonResult = this._config.comparisonStrategy.compare(
      currentVersion,
      latestVersion
    );

    if (comparisonResult === VersionComparisonResult.DIFFERENT) {
      this.updateStatus(VersionCheckStatus.MISMATCH);
      this.handleVersionMismatch(
        this.createResult(VersionCheckStatus.MISMATCH),
        source
      );
      return this.createResult(VersionCheckStatus.MISMATCH);
    } else if (comparisonResult === VersionComparisonResult.SAME) {
      this.updateStatus(VersionCheckStatus.UP_TO_DATE);
      return this.createResult(VersionCheckStatus.UP_TO_DATE);
    } else {
      this.updateStatus(VersionCheckStatus.ERROR);
      return this.createResult(
        VersionCheckStatus.ERROR,
        'Unable to compare versions'
      );
    }
  }

  /**
   * Handle version mismatch detection.
   */
  private handleVersionMismatch(
    result: VersionCheckResult,
    source: VersionMismatchEvent['source']
  ): void {
    const currentVersion = this._currentVersion();
    const latestVersion = this._latestVersion();

    if (!currentVersion || !latestVersion) {
      return;
    }

    const event: VersionMismatchEvent = {
      currentVersion,
      latestVersion,
      timestamp: new Date(),
      source,
    };

    this.versionMismatchSubject$.next(event);

    // Auto-prompt user if configured
    if (this._config.autoPromptUser && this._config.enableNotifications) {
      // Note: Actual notification display would be delegated to @buildmotion/notifications
      // or handled by the consuming application
      console.warn('Version mismatch detected:', event);
    }
  }

  /**
   * Update the version check status.
   */
  private updateStatus(status: VersionCheckStatus): void {
    this._versionStatus.set(status);
    this.versionStatusSubject$.next(status);
  }

  /**
   * Create a version check result object.
   */
  private createResult(
    status: VersionCheckStatus,
    error?: string
  ): VersionCheckResult {
    return {
      status,
      mismatch: status === VersionCheckStatus.MISMATCH,
      currentVersion: this._currentVersion(),
      latestVersion: this._latestVersion(),
      timestamp: new Date(),
      error,
    };
  }
}

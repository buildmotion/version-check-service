import { TestBed, fakeAsync, tick, flush } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router, NavigationEnd } from '@angular/router';
import { Subject } from 'rxjs';

import { VersionCheckService } from './version-check.service';
import { VersionCheckConfig } from './config/version-check.config';
import { VERSION_CHECK_CONFIG } from './version-check.tokens';
import { VersionCheckStatus } from './models/version-check-status.enum';
import { VersionInfo } from './models/version-info.model';
import { VersionCheckResult } from './models/version-check-result.model';
import { VersionMismatchEvent } from './models/version-mismatch-event.model';
import { DefaultVersionComparisonStrategy } from './strategies/default-version-comparison.strategy';
import { GitHashComparisonStrategy } from './strategies/git-hash-comparison.strategy';
import { BuildNumberComparisonStrategy } from './strategies/build-number-comparison.strategy';
import { VersionComparisonResult } from './models/version-comparison-result.enum';

/**
 * Comprehensive test suite for VersionCheckService
 * Coverage: Happy Path, Alternate Flow, and Negative Tests
 * Target: 100% code coverage
 */
describe('VersionCheckService', () => {
  let service: VersionCheckService;
  let httpMock: HttpTestingController;
  let mockRouter: any;

  const mockCurrentVersion: VersionInfo = {
    version: '1.0.0',
    buildTimestamp: '2024-01-01T00:00:00Z',
    buildNumber: 100,
    gitHash: 'abc123',
    environment: 'production',
  };

  const mockLatestVersion: VersionInfo = {
    version: '1.0.1',
    buildTimestamp: '2024-01-15T00:00:00Z',
    buildNumber: 101,
    gitHash: 'def456',
    environment: 'production',
  };

  const testConfig: VersionCheckConfig = {
    enabled: false, // Start disabled for manual control
    checkInterval: 5000,
    versionEndpoint: '/test-version.json',
    currentVersion: mockCurrentVersion,
    usePolling: false,
    useServiceWorker: false,
    checkOnFocus: false,
    checkOnRouteChange: false,
    comparisonStrategy: new DefaultVersionComparisonStrategy(),
  };

  beforeEach(() => {
    mockRouter = {
      events: new Subject(),
    };

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        VersionCheckService,
        { provide: VERSION_CHECK_CONFIG, useValue: testConfig },
        { provide: Router, useValue: mockRouter },
      ],
    });

    service = TestBed.inject(VersionCheckService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    service.ngOnDestroy();
  });

  // ===== INITIALIZATION TESTS =====
  describe('Initialization', () => {
    describe('Happy Path', () => {
      it('should be created', () => {
        expect(service).toBeTruthy();
      });

      it('should have a service name', () => {
        expect(service.serviceName).toBe('VersionCheckService');
      });

      it('should have a unique ID', () => {
        expect(service.id).toBeTruthy();
      });

      it('should initialize with DISABLED status when disabled in config', () => {
        expect(service.versionStatus()).toBe(VersionCheckStatus.DISABLED);
      });

      it('should initialize with current version from config', () => {
        expect(service.currentVersion()).toEqual(mockCurrentVersion);
      });
    });

    describe('Alternate Flow', () => {
      it('should initialize with IDLE status when enabled', () => {
        const enabledConfig: VersionCheckConfig = { ...testConfig, enabled: true };
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          imports: [HttpClientTestingModule],
          providers: [
            VersionCheckService,
            { provide: VERSION_CHECK_CONFIG, useValue: enabledConfig },
          ],
        });

        const enabledService = TestBed.inject(VersionCheckService);
        expect(enabledService.versionStatus()).toBe(VersionCheckStatus.IDLE);
        enabledService.ngOnDestroy();
        TestBed.inject(HttpTestingController).verify();
      });

      it('should initialize without config', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          imports: [HttpClientTestingModule],
          providers: [VersionCheckService],
        });

        const noConfigService = TestBed.inject(VersionCheckService);
        const httpMock2 = TestBed.inject(HttpTestingController);
        
        expect(noConfigService).toBeTruthy();
        // Service auto-initializes which may trigger polling
        const status = noConfigService.versionStatus();
        expect([VersionCheckStatus.IDLE, VersionCheckStatus.CHECKING].includes(status)).toBe(true);
        
        // Clean up any pending requests
        const reqs = httpMock2.match((request) =>
          request.url.includes('/version.json')
        );
        reqs.forEach(req => req.flush({ version: '1.0.0' }));
        
        noConfigService.ngOnDestroy();
        httpMock2.verify();
      });

      it('should initialize without current version in config', () => {
        const noVersionConfig: VersionCheckConfig = { ...testConfig, currentVersion: undefined };
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          imports: [HttpClientTestingModule],
          providers: [
            VersionCheckService,
            { provide: VERSION_CHECK_CONFIG, useValue: noVersionConfig },
          ],
        });

        const noVersionService = TestBed.inject(VersionCheckService);
        expect(noVersionService.currentVersion()).toBeNull();
        noVersionService.ngOnDestroy();
        TestBed.inject(HttpTestingController).verify();
      });
    });
  });

  // ===== SIGNAL API TESTS =====
  describe('Signal API', () => {
    describe('Happy Path', () => {
      it('should expose currentVersion as a signal', () => {
        expect(service.currentVersion()).toEqual(mockCurrentVersion);
      });

      it('should expose latestVersion as a signal', () => {
        expect(service.latestVersion()).toBeNull();
      });

      it('should expose versionStatus as a signal', () => {
        expect(service.versionStatus()).toBe(VersionCheckStatus.DISABLED);
      });

      it('should compute hasMismatch correctly when no mismatch', () => {
        expect(service.hasMismatch()).toBe(false);
      });
    });

    describe('Alternate Flow', () => {
      it('should update hasMismatch signal when mismatch detected', (done) => {
        service.configure({ enabled: true });

        service.checkVersion().subscribe((result) => {
          if (result.mismatch) {
            expect(service.hasMismatch()).toBe(true);
            expect(service.versionStatus()).toBe(VersionCheckStatus.MISMATCH);
            expect(service.latestVersion()).toEqual(mockLatestVersion);
            done();
          }
        });

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockLatestVersion);
      });
    });
  });

  // ===== OBSERVABLE API TESTS =====
  describe('Observable API', () => {
    describe('Happy Path', () => {
      it('should emit status changes through versionStatus$', (done) => {
        service.versionStatus$.subscribe((status) => {
          expect(status).toBe(VersionCheckStatus.DISABLED);
          done();
        });
      });

      it('should emit mismatch events through versionMismatch$', (done) => {
        service.configure({ enabled: true });

        service.versionMismatch$.subscribe((event: VersionMismatchEvent) => {
          expect(event).toBeTruthy();
          expect(event.currentVersion).toEqual(mockCurrentVersion);
          expect(event.latestVersion).toEqual(mockLatestVersion);
          expect(event.source).toBe('manual');
          expect(event.timestamp).toBeInstanceOf(Date);
          done();
        });

        service.checkVersion().subscribe();

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockLatestVersion);
      });
    });
  });

  // ===== CHECK VERSION TESTS =====
  describe('checkVersion()', () => {
    beforeEach(() => {
      service.configure({ enabled: true });
    });

    describe('Happy Path', () => {
      it('should fetch version info from endpoint', () => {
        service.checkVersion().subscribe();

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        expect(req.request.method).toBe('GET');
        req.flush(mockLatestVersion);
      });

      it('should detect version mismatch', (done) => {
        service.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.mismatch).toBe(true);
          expect(result.status).toBe(VersionCheckStatus.MISMATCH);
          expect(result.latestVersion).toEqual(mockLatestVersion);
          expect(result.currentVersion).toEqual(mockCurrentVersion);
          expect(result.timestamp).toBeInstanceOf(Date);
          expect(result.error).toBeUndefined();
          done();
        });

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockLatestVersion);
      });

      it('should detect matching versions', (done) => {
        service.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.mismatch).toBe(false);
          expect(result.status).toBe(VersionCheckStatus.UP_TO_DATE);
          done();
        });

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockCurrentVersion);
      });

      it('should include cache buster in request', () => {
        service.checkVersion().subscribe();

        const req = httpMock.expectOne((request) =>
          request.url.includes('?t=')
        );
        expect(req.request.url).toMatch(/\?t=\d+/);
        req.flush(mockLatestVersion);
      });
    });

    describe('Alternate Flow', () => {
      it('should set first fetched version as current when no current version', (done) => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          imports: [HttpClientTestingModule],
          providers: [
            VersionCheckService,
            {
              provide: VERSION_CHECK_CONFIG,
              useValue: { ...testConfig, enabled: true, currentVersion: undefined },
            },
          ],
        });

        const noVersionService = TestBed.inject(VersionCheckService);
        const httpMock2 = TestBed.inject(HttpTestingController);

        noVersionService.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.status).toBe(VersionCheckStatus.UP_TO_DATE);
          expect(noVersionService.currentVersion()).toEqual(mockLatestVersion);
          done();
        });

        const req = httpMock2.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockLatestVersion);
        
        httpMock2.verify();
        noVersionService.ngOnDestroy();
      });

      it('should normalize version info with defaults', (done) => {
        service.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.latestVersion?.version).toBe('1.0.1');
          done();
        });

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush({ version: '1.0.1' });
      });

      it('should handle version comparison returning UNKNOWN', (done) => {
        const unknownStrategy = {
          compare: () => VersionComparisonResult.UNKNOWN,
        };

        service.configure({ comparisonStrategy: unknownStrategy as any });

        service.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.status).toBe(VersionCheckStatus.ERROR);
          expect(result.error).toBe('Unable to compare versions');
          done();
        });

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockLatestVersion);
      });
    });

    describe('Negative Tests', () => {
      it('should return DISABLED status when service is disabled', (done) => {
        service.configure({ enabled: false });

        service.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.status).toBe(VersionCheckStatus.DISABLED);
          expect(result.mismatch).toBe(false);
          done();
        });

        httpMock.expectNone('/test-version.json');
      });

      it('should handle HTTP errors gracefully', (done) => {
        // Configure with no retries to avoid timeout
        service.configure({ enabled: true, maxRetryAttempts: 0 });
        
        service.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.status).toBe(VersionCheckStatus.ERROR);
          expect(result.error).toBeTruthy();
          expect(result.mismatch).toBe(false);
          done();
        });

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush('Error', { status: 500, statusText: 'Internal Server Error' });
      }, 10000);

      it('should normalize missing version to 0.0.0', (done) => {
        service.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.latestVersion?.version).toBe('0.0.0');
          done();
        });

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush({});
      });
    });
  });

  // ===== CONFIGURE TESTS =====
  describe('configure()', () => {
    describe('Happy Path', () => {
      it('should update configuration', () => {
        service.configure({ checkInterval: 10000 });
        expect(service).toBeTruthy();
      });

      it('should enable service when enabled set to true from disabled', () => {
        expect(service.versionStatus()).toBe(VersionCheckStatus.DISABLED);

        service.configure({ enabled: true });
        expect(service.versionStatus()).toBe(VersionCheckStatus.IDLE);
      });
    });

    describe('Alternate Flow', () => {
      it('should restart polling when interval changed and polling active', fakeAsync(() => {
        service.configure({ enabled: true, usePolling: true, checkInterval: 1000 });
        service.startPolling();

        // Handle initial check and any auto-init requests
        const initialReqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        initialReqs.forEach(req => req.flush(mockCurrentVersion));

        tick(1000);

        let req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockCurrentVersion);

        // Change interval - should restart polling
        service.configure({ checkInterval: 2000 });

        // Handle restart requests
        const restartReqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        restartReqs.forEach(req => req.flush(mockCurrentVersion));

        tick(2000);

        req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockCurrentVersion);

        service.stopPolling();
        flush();
      }));
    });

    describe('Negative Tests', () => {
      it('should disable service when enabled set to false', () => {
        service.configure({ enabled: true });
        expect(service.versionStatus()).toBe(VersionCheckStatus.IDLE);

        service.configure({ enabled: false });
        expect(service.versionStatus()).toBe(VersionCheckStatus.DISABLED);
      });

      it('should stop polling when disabled', fakeAsync(() => {
        service.configure({ enabled: true, usePolling: true });
        service.startPolling();

        // Handle initial requests
        const initialReqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        initialReqs.forEach(req => req.flush(mockCurrentVersion));

        service.configure({ enabled: false });

        tick(10000);

        httpMock.expectNone('/test-version.json');
        flush();
      }));
    });
  });

  // ===== POLLING TESTS =====
  describe('startPolling() and stopPolling()', () => {
    beforeEach(() => {
      service.configure({ enabled: true, usePolling: true });
    });

    describe('Happy Path', () => {
      it('should start polling when called', fakeAsync(() => {
        service.startPolling(1000);

        // Handle initial request
        let reqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        reqs.forEach(req => req.flush(mockCurrentVersion));

        tick(1000);

        let req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockCurrentVersion);

        service.stopPolling();
        flush();
      }));

      it('should perform initial check when starting polling', () => {
        service.startPolling(10000);

        const reqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        expect(reqs.length).toBeGreaterThan(0);
        reqs.forEach(req => req.flush(mockLatestVersion));

        service.stopPolling();
      });

      it('should stop polling when called', fakeAsync(() => {
        service.startPolling(1000);

        const reqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        reqs.forEach(req => req.flush(mockCurrentVersion));

        service.stopPolling();

        tick(5000);

        httpMock.expectNone('/test-version.json');
        flush();
      }));
    });

    describe('Negative Tests', () => {
      it('should not start polling when disabled', fakeAsync(() => {
        service.configure({ enabled: false, usePolling: true });
        service.startPolling();

        tick(1000);

        const reqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        reqs.forEach(req => req.flush(mockCurrentVersion)); // Clean up any existing requests
        
        tick(5000); // Wait additional time to verify no new requests
        
        const newReqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        expect(newReqs.length).toBe(0);
        flush();
      }));

      it('should not start polling when usePolling is false', fakeAsync(() => {
        service.configure({ enabled: true, usePolling: false });
        service.startPolling();

        tick(1000);

        const reqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        reqs.forEach(req => req.flush(mockCurrentVersion)); // Clean up any existing requests
        
        tick(5000); // Wait additional time to verify no new requests
        
        const newReqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        expect(newReqs.length).toBe(0);
        flush();
      }));

      it('should handle multiple stopPolling calls safely', () => {
        service.startPolling(1000);

        const reqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        reqs.forEach(req => req.flush(mockCurrentVersion));

        service.stopPolling();
        service.stopPolling();
        expect(service).toBeTruthy();
      });
    });
  });

  // ===== COMPARISON STRATEGY TESTS =====
  describe('Version Comparison Strategies', () => {
    describe('Happy Path', () => {
      it('should use default comparison strategy', (done) => {
        service.configure({ enabled: true });

        service.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.mismatch).toBe(true);
          done();
        });

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockLatestVersion);
      });

      it('should use custom git hash comparison strategy', (done) => {
        service.configure({
          enabled: true,
          comparisonStrategy: new GitHashComparisonStrategy(),
        });

        service.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.mismatch).toBe(true);
          done();
        });

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockLatestVersion);
      });

      it('should use build number comparison strategy', (done) => {
        service.configure({
          enabled: true,
          comparisonStrategy: new BuildNumberComparisonStrategy(),
        });

        service.checkVersion().subscribe((result: VersionCheckResult) => {
          expect(result.mismatch).toBe(true);
          done();
        });

        const req = httpMock.expectOne((request) =>
          request.url.includes('/test-version.json')
        );
        req.flush(mockLatestVersion);
      });
    });
  });

  // ===== CLEANUP TESTS =====
  describe('Cleanup', () => {
    describe('Happy Path', () => {
      it('should cleanup on destroy', () => {
        service.ngOnDestroy();
        expect(service).toBeTruthy();
      });

      it('should stop polling on destroy', fakeAsync(() => {
        service.configure({ enabled: true, usePolling: true });
        service.startPolling(1000);

        const reqs = httpMock.match((request) =>
          request.url.includes('/test-version.json')
        );
        reqs.forEach(req => req.flush(mockLatestVersion));

        service.ngOnDestroy();

        tick(5000);

        httpMock.expectNone('/test-version.json');
        flush();
      }));
    });
  });

  // ===== EDGE CASES =====
  describe('Edge Cases', () => {
    it('should handle router not available', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [HttpClientTestingModule],
        providers: [
          VersionCheckService,
          { provide: VERSION_CHECK_CONFIG, useValue: { ...testConfig, enabled: true, checkOnRouteChange: true } },
        ],
      });

      const noRouterService = TestBed.inject(VersionCheckService);
      expect(noRouterService).toBeTruthy();
      noRouterService.ngOnDestroy();
      TestBed.inject(HttpTestingController).verify();
    });

    it('should handle service worker not available', () => {
      service.configure({ enabled: true, useServiceWorker: true });
      expect(service).toBeTruthy();
    });

    it('should handle focus check initialization', () => {
      service.configure({ enabled: true, checkOnFocus: true });
      expect(service).toBeTruthy();
    });
  });
});

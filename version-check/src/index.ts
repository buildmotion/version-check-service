// Main service
export * from './lib/version-check.service';
export * from './lib/provide-version-check';
export * from './lib/version-check.tokens';

// Configuration
export * from './lib/config/version-check.config';

// Models and interfaces
export * from './lib/models/version-info.model';
export * from './lib/models/version-check-status.enum';
export * from './lib/models/version-check-result.model';
export * from './lib/models/version-mismatch-event.model';
export * from './lib/models/version-comparison-result.enum';
export * from './lib/models/update-prompt-options.model';

// Strategies
export * from './lib/strategies/version-comparison-strategy.interface';
export * from './lib/strategies/default-version-comparison.strategy';
export * from './lib/strategies/git-hash-comparison.strategy';
export * from './lib/strategies/build-number-comparison.strategy';


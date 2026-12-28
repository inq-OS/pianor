/**
 * The per-test coverage run of the weekly test audit (`npm run test:audit:coverage`, docs/testing.md section 12): the
 * project's own test configuration, with Istanbul coverage (its counters can be read and reset from a test, V8's cannot)
 * and the setup file that records each test. No gate: the 90% gate stays with `npm run test:coverage`.
 */
import { defineConfig, mergeConfig } from 'vitest/config';
import project from '../../vite.config.ts';
import { scaleTimeoutsPlugin } from './scaleTimeouts.ts';

export default defineConfig((env) =>
  mergeConfig(project(env), {
    plugins: [scaleTimeoutsPlugin(3)], // as in the nightly count: a sound long test is not cut off
    test: {
      setupFiles: ['tools/test-audit/perTestCoverage.ts'],
      globalSetup: ['tools/test-audit/clearPerTest.ts'],
      coverage: {
        enabled: true,
        provider: 'istanbul',
        reporter: [],
        thresholds: { lines: 0, branches: 0, functions: 0, statements: 0 },
        include: ['src/**/*.ts', 'tools/**/*.ts'],
        exclude: ['**/*.test.ts', 'tools/test/**', 'tools/test-audit/**'],
      },
    },
  }),
);

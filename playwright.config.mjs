import { defineConfig } from '@playwright/test';

const baseURL = `http://127.0.0.1:${Number(process.env.PORT || 4173)}`;
const ci = !!process.env.CI;
const critical = /critical\.spec\.mjs$/;

export default defineConfig({
	testDir: './tests/e2e',
	testMatch: '**/*.spec.mjs',
	fullyParallel: true,
	forbidOnly: ci,
	workers: ci ? 2 : undefined,
	retries: ci ? 1 : 0,
	failOnFlakyTests: ci,
	grepInvert: process.env.VISUAL === '1' ? undefined : /@visual/,
	reporter: ci
		? [
			['line'],
			['html', { open: 'never' }],
			['json', { outputFile: 'test-results/report.json' }],
			['./tests/e2e/coverage.mjs'],
		]
		: 'list',
	snapshotPathTemplate: '{testDir}/golden/{arg}{ext}',
	updateSnapshots: 'none',
	use: {
		baseURL,
		viewport: { width: 1440, height: 900 },
		locale: 'pt-BR',
		timezoneId: 'America/Sao_Paulo',
		serviceWorkers: 'block',
		screenshot: 'only-on-failure',
		trace: 'retain-on-failure',
	},
	projects: [
		{ name: 'chromium', use: { browserName: 'chromium' } },
		{ name: 'firefox', testMatch: critical, use: { browserName: 'firefox' } },
		{ name: 'webkit', testMatch: critical, use: { browserName: 'webkit' } },
	],
	webServer: {
		command: 'node scripts/serve.mjs',
		url: baseURL,
		reuseExistingServer: !ci,
	},
});

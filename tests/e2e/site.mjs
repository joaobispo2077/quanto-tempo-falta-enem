import { test as base, expect } from '@playwright/test';

export { expect };
export const locales = {
	'/': 'pt-BR',
	'/es-419/': 'es-419',
	'/es-es/': 'es-ES',
	'/en/': 'en',
	'/fr/': 'fr',
	'/ja/': 'ja',
	'/zh-hans/': 'zh-Hans',
	'/zh-hant/': 'zh-Hant',
	'/ko/': 'ko',
};
export const themes = ['light', 'dark', 'japanese', 'flip', 'digital'];
export const sizes = [[360, 800], [390, 844], [768, 1024], [1280, 800], [1440, 900], [1920, 1080]];
export const deadline = Date.parse('2027-11-07T16:00:00Z');
export const start = deadline - (((128 * 24 + 9) * 60 + 36) * 60 + 24) * 1000;

// No page or popup may contact a third party, even if a navigation test fails.
export const test = base.extend({
	networkGuard: [async ({ context, baseURL }, use) => {
		const failures = [];
		context.on('weberror', error => failures.push(String(error.error())));
		context.on('response', response => {
			if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
		});
		await context.route('**/*', route => {
			const url = new URL(route.request().url());
			if (url.origin === baseURL) return route.continue();
			if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
				return route.fulfill({ contentType: 'application/javascript', body: '' });
			}
			failures.push(`Unexpected request to ${url.href}`);
			return route.abort();
		});
		await use();
		expect(failures, 'Network and script errors').toEqual([]);
	}, { auto: true }],
});

export async function freeze(page, now = start) {
	await page.clock.install({ time: new Date(now - 5000) });
	await page.clock.pauseAt(new Date(now));
}

export async function open(page, { path = '/', theme, now } = {}) {
	await freeze(page, now);
	if (theme) await page.addInitScript(value => localStorage.setItem('theme', value), theme);
	await page.goto(path);
	await page.evaluate(() => document.fonts.ready);
}

export async function expectTime(page, ...values) {
	await expect(page.locator('.count')).toHaveAttribute('data-state', 'estimate');
	await expect(page.locator('#days, #hours, #minutes, #seconds')).toHaveText(values);
}

export async function chooseTheme(page, theme) {
	await page.locator('#theme-toggle').click();
	await page.locator(`[data-theme-choice="${theme}"]`).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
	await expect(page.locator('#theme-menu')).toBeHidden();
}

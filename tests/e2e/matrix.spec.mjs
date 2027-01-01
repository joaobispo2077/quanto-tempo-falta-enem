import { test, expect, locales, themes, sizes, open } from './site.mjs';
import { checkLayout } from './layout.mjs';

const full = process.env.FULL_MATRIX === '1';
for (const [path, lang] of Object.entries(locales)) {
	for (const [width, height] of sizes) {
		for (const theme of themes) {
			if (!full && path !== '/' && !(theme === 'light' && [360, 1440].includes(width))) continue;
			test(`${lang} / ${theme} / ${width} × ${height}`, { tag: '@matrix' }, async ({ page }) => {
				await page.setViewportSize({ width, height });
				await open(page, { path, theme });
				await checkLayout(page, { path, lang, theme, width, height });
			});
		}
	}
}

for (const [width, height, zoom] of [[320, 640, 1], [769, 900, 1], [844, 390, 1], [720, 450, 2]]) {
	test(`Reflow / fr / ${width} × ${height} / ${zoom * 100}%`, async ({ page }) => {
		// At 200% page zoom a 1440 × 900 window presents a 720 × 450 CSS layout viewport.
		await page.setViewportSize({ width, height });
		await open(page, { path: '/fr/', theme: 'flip' });
		await checkLayout(page, { path: '/fr/', lang: 'fr', theme: 'flip', width, height, reflow: true });
	});
}

for (const [width, height] of [[360, 800], [1440, 900]]) {
	for (const theme of width === 360 ? themes : ['light']) {
		test(`Hero / ${theme} / ${width}`, { tag: '@visual' }, async ({ page }) => {
			await page.setViewportSize({ width, height });
			await open(page, { theme });
			await expect(page).toHaveScreenshot(`hero-${theme}-${width}.png`, { animations: 'disabled', maxDiffPixelRatio: 0.002 });
		});
	}
}

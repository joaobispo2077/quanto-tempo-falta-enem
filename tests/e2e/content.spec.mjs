import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, start, themes } from './site.mjs';

// Independent of the site generator. Never follow affiliate links in the browser.
const affiliateLinks = [
	'B01tREf4I', 'B0gwantFR', 'B0hEHaGfX', 'B0bduBLm5', 'B02j1fMOV', 'B0bGTtlOO',
	'B091B51yK', 'B08TzUb3F', 'B04lHS7IU', 'B0cXoHqVA', 'B00NqHyoB',
].map(id => 'https://link.amazon/' + id);
const g1 = 'https://g1.globo.com/educacao/enem/';
const links = [
	...affiliateLinks, g1,
	'https://enem.inep.gov.br/participante/',
	'https://www.educamaisbrasil.com.br/enem/isencao',
	'https://fs.blog/feynman-learning-technique/',
	'https://www.nytimes.com/2020/06/23/magazine/pomodoro-technique.html',
	'https://www.investopedia.com/terms/p/paretoprinciple.asp',
	'https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem',
	'https://novatec.com.br/manga.php?utm_source=joaobispo2077.com',
	'https://nete.unilasalle.edu.br/wp-content/uploads/2024/02/Masaaki.pdf?utm_source=joaobispo2077.com',
];

test('all original destinations, attribution parameters and ten WebP covers', async ({ page }) => {
	await open(page);
	const urls = await page.locator('a[href^="https://"]').evaluateAll(nodes => nodes.map(node => node.href));
	expect(urls).toEqual(expect.arrayContaining(links));
	expect(urls.filter(url => url.startsWith('https://link.amazon/')).sort()).toEqual([...affiliateLinks].sort());
	const covers = page.locator('a[href^="https://link.amazon/"] img');
	await expect(covers).toHaveCount(10);
	for (const cover of await covers.all()) {
		await cover.scrollIntoViewIfNeeded();
		await expect(cover).toHaveAttribute('src', /\.webp$/);
		await expect.poll(() => cover.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
	}
});

test('six study and shelf shortcuts and six return links', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await open(page);
	for (const [summary, targets] of Object.entries({
		techniques: ['feynman', 'pomodoro', 'pareto'],
		guides: ['biology', 'physics', 'math'],
	})) {
		for (const id of targets) {
			await page.locator(`a[href="#${id}"]`).first().press('Enter');
			await expect(page).toHaveURL('/#' + id);
			await expect(page.locator('#' + id)).toBeInViewport();
			await page.locator(`#${id} a[href="#${summary}"]`).press('Enter');
			await expect(page).toHaveURL('/#' + summary);
			await expect(page.locator('#' + summary)).toBeInViewport();
		}
	}
});

for (const width of [360, 1440]) {
	test(`Pareto retains the student and both percentages at ${width}`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		await open(page);
		const images = page.locator('img[src*="pareto" i]');
		await expect(images).toHaveCount(2);
		for (const image of await images.all()) {
			await image.scrollIntoViewIfNeeded();
			// A lazy picture may switch sources during scrolling. Measure the decoded image.
			await expect(async () => {
				const ratios = await image.evaluate(async img => {
					await img.decode();
					return {
						source: img.naturalWidth / img.naturalHeight,
						rendered: img.clientWidth / img.clientHeight,
					};
				});
				expect(ratios.source).toBeCloseTo(1.5, 2);
				expect(ratios.rendered).toBeCloseTo(1.5, 1);
			}).toPass({ timeout: 5000 });
		}
	});
}

test('keyboard traverses controls and links in reading order with visible focus', async ({ page }) => {
	await open(page);
	const controls = page.locator('summary:visible, button:visible, a[href]:visible');
	const count = await controls.count();
	expect(count).toBeGreaterThanOrEqual(20);
	for (let i = 0; i < count; i++) {
		await page.keyboard.press('Tab');
		const control = controls.nth(i);
		await expect(control).toBeFocused();
		await expect(control).toHaveAccessibleName(/\S/);
		expect(await control.evaluate(node => {
			const style = getComputedStyle(node);
			return node.matches(':focus-visible') && (parseFloat(style.outlineWidth) > 0 || style.boxShadow !== 'none');
		}), `Focus ring for control ${i}`).toBe(true);
	}
});

test('Enter on G1 navigates to the named source', async ({ page, context }) => {
	await open(page);
	await context.route(g1, route => route.fulfill({ body: 'G1' }));
	const request = context.waitForEvent('request', request => request.url() === g1 && request.isNavigationRequest());
	await page.locator(`a[href="${g1}"]`).first().press('Enter');
	await request;
});

for (const theme of themes) {
	test(`serious and critical accessibility issues / ${theme}`, async ({ page }) => {
		// Keep timers real for axe's work queue while fixing the displayed date.
		await page.clock.setFixedTime(new Date(start));
		await page.addInitScript(value => localStorage.setItem('theme', value), theme);
		await page.goto('/');
		await page.evaluate(() => document.fonts.ready);
		for (const menu of (theme === 'light' ? [null, 'theme', 'language'] : [null])) {
			if (menu) await page.locator(`#${menu}-toggle`).click();
			const results = await new AxeBuilder({ page }).analyze();
			const issues = results.violations.filter(v => ['serious', 'critical'].includes(v.impact))
				.map(v => ({ id: v.id, help: v.helpUrl, nodes: v.nodes.map(node => [node.target, node.failureSummary]) }));
			expect.soft(issues, menu || 'full page').toEqual([]);
			if (menu) await page.keyboard.press('Escape');
		}
	});
}

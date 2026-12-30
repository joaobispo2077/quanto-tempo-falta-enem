import { expect, expectTime } from './site.mjs';
import estimates from '../../content/estimate.json' with { type: 'json' };

export async function checkLayout(page, { path, lang, theme, width, height, reflow = false }) {
	await expect(page.locator('html')).toHaveAttribute('lang', lang);
	await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
	await expect(page.locator('.countdown .estimate-badge')).toBeVisible();
	await expect(page.locator('#status')).toContainText(estimates[lang].notice);
	await expectTime(page, '128', '09', '36', '24');
	await expect(page.locator('.quote')).toContainText('💪');
	await expect(page.locator('.quote:is(a,button,[role=button]), .quote :is(a,button)')).toHaveCount(0);
	await expect(page.locator('time#deadline[datetime]')).toBeVisible();
	await expect(page.locator('.count > li')).toHaveCount(4);
	const result = await page.evaluate(() => {
		const box = node => node.getBoundingClientRect();
		const heading = box(document.querySelector('h1'));
		const cells = [...document.querySelectorAll('.count > li')];
		const problems = [];
		for (const node of document.querySelectorAll('h1,.quote,.count > li,#deadline,.countdown .estimate-badge,#status,#theme-toggle,#language-toggle')) {
			const rect = box(node);
			const name = node.id || node.className || node.tagName;
			if (!rect.width || !rect.height || rect.left < -1 || rect.right > innerWidth + 1) problems.push(name + ' off screen');
			if (node.clientWidth && node.scrollWidth > node.clientWidth + 1) problems.push(name + ' clipped horizontally');
			if (node.clientHeight && node.scrollHeight > node.clientHeight + 1) problems.push(name + ' clipped vertically');
			if (node.matches('summary') && rect.bottom > heading.top && rect.top < heading.bottom
				&& rect.left < heading.right && rect.right > heading.left) problems.push(name + ' covers heading');
		}
		return {
			width: document.documentElement.scrollWidth,
			firstSection: Math.min(...['#table-metadata-before-exam', '.study-techniques'].map(s => box(document.querySelector(s)).top)),
			lastHeroItem: Math.max(...[...document.querySelectorAll('#deadline,.quote,.count,#status,.countdown .estimate-badge')].map(node => box(node).bottom)),
			order: cells.map(node => node.querySelector('#days,#hours,#minutes,#seconds')?.id),
			cells: cells.map(node => box(node).toJSON()),
			problems,
		};
	});
	expect(result.problems, path).toEqual([]);
	expect(result.width).toBeLessThanOrEqual(width);
	expect(result.firstSection).toBeGreaterThanOrEqual(height - 1);
	if (!reflow) expect(result.lastHeroItem).toBeLessThanOrEqual(height + 1);
	expect(result.order).toEqual(['days', 'hours', 'minutes', 'seconds']);
	const columns = width <= 768 ? 2 : 4;
	for (const [i, cell] of result.cells.entries()) {
		if (i % columns) {
			expect(cell.left).toBeGreaterThanOrEqual(result.cells[i - 1].right);
			expect(cell.top).toBeCloseTo(result.cells[i - 1].top, 0);
		}
		if (i >= columns) {
			expect(cell.left).toBeCloseTo(result.cells[i - columns].left, 0);
			expect(cell.top).toBeGreaterThanOrEqual(result.cells[i - columns].bottom);
		}
	}
}

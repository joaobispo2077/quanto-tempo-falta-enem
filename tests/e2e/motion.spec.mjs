import { test, expect, deadline, open, expectTime, chooseTheme } from './site.mjs';

test('Grafite folds just the two changing cells in two 160 ms phases', async ({ page }) => {
	await open(page, { theme: 'flip', now: deadline - 2_160_000 });
	await expectTime(page, '00', '00', '36', '00');
	// Playwright's clock controls JS. Pause CSS in the browser before seeking its own timeline.
	await page.evaluate(() => {
		const timer = document.querySelector('.count');
		timer.addEventListener('animationstart', () => {
			for (const animation of timer.getAnimations({ subtree: true })) animation.pause();
		}, { once: true });
	});
	await page.clock.runFor(1000);
	await expectTime(page, '00', '00', '35', '59');
	const phases = await page.locator('.count li').evaluateAll(nodes => nodes.map(node => {
		const animations = node.getAnimations({ subtree: true });
		return animations.map(animation => {
			animation.pause();
			const { duration, delay } = animation.effect.getTiming();
			const transforms = [0, 80, 160, 240, 320].map(ms => {
				animation.currentTime = ms;
				return getComputedStyle(animation.effect.target).transform;
			});
			return { name: animation.animationName, duration, delay, transforms };
		});
	}));
	expect(phases.map(cell => cell.length)).toEqual([0, 0, 2, 2]);
	for (const cell of phases.slice(2)) {
		for (const [name, delay] of [['flip-top', 0], ['flip-bottom', 160]]) {
			const phase = cell.find(item => item.name === name);
			expect(phase).toMatchObject({ duration: 160, delay });
			const start = delay / 80;
			expect(new Set(phase.transforms.slice(start, start + 3)).size).toBe(3);
		}
	}
	await page.clock.runFor(320);
	await expectTime(page, '00', '00', '35', '59');
});

test('Digital has one non-overlapping display per unit, with proportional tick marks', async ({ page }) => {
	await open(page, { theme: 'digital' });
	await expectTime(page, '128', '09', '36', '24');
	const cells = page.locator('.count li');
	for (const [i, [value, active]] of [['128', 22], ['09', 23], ['36', 36], ['24', 24]].entries()) {
		const ring = cells.nth(i).locator('[data-ring]');
		const digits = cells.nth(i).locator('[data-segments]');
		await expect(ring).toHaveAttribute('data-active', String(active));
		await expect(ring).toHaveAttribute('data-value', String(Number(value)));
		await expect(digits).toHaveAttribute('data-value', value);
		await expect(digits).toBeVisible();
		const boxes = await digits.evaluate(el => Array.from(el.children, node => node.getBoundingClientRect().toJSON()));
		expect(boxes.length).toBe(value.length);
		for (let n = 1; n < boxes.length; n++) expect(boxes[n].left).toBeGreaterThanOrEqual(boxes[n - 1].right);
	}
	await chooseTheme(page, 'flip');
	await page.clock.setSystemTime(new Date(deadline - 2_160_000));
	await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
	await expectTime(page, '00', '00', '36', '00');
	await chooseTheme(page, 'digital');
	await page.clock.runFor(1000);
	await expectTime(page, '00', '00', '35', '59');
	await expect(cells.last().locator('[data-ring]')).toHaveAttribute('data-active', '59');
	await expect(cells.last().locator('[data-segments]')).toHaveAttribute('data-value', '59');
});

for (const invalid of ['missing', 'invalid']) {
	test(`${invalid} deadline stays pending without a false countdown`, async ({ page }) => {
		await page.route('/', async route => {
			const response = await route.fetch();
			const html = await response.text();
			const body = html.replace(/<time\b[^>]*id="deadline"[^>]*>/, tag =>
				tag.replace(/datetime="[^"]+"/, invalid === 'missing' ? '' : 'datetime="not-a-date"'));
			expect(body).not.toBe(html);
			await route.fulfill({ response, body });
		});
		await open(page);
		await page.clock.fastForward(60_000);
		await expect(page.locator('.count')).toHaveAttribute('data-state', 'pending');
		await expect(page.getByRole('status')).toHaveText('Aguardando o Inep divulgar a próxima data.');
		await expect(page.locator('.count')).not.toContainText(/NaN|Infinity|-\d/);
	});
}

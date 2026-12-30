import { test, expect, chooseTheme, locales, themes, open, expectTime } from './site.mjs';
import estimates from '../../content/estimate.json' with { type: 'json' };

function opacity(control) {
	return control.evaluate(node => {
		let opacity = 1;
		for (; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
		return opacity;
	});
}

for (const name of ['theme', 'language']) {
	test(`${name} menu has hover, keyboard, dismissal and active states`, async ({ page }) => {
		await open(page);
		const button = page.locator(`#${name}-toggle`);
		const menu = page.locator(`#${name}-menu`);
		await expect(menu).toBeHidden();
		await expect(button).toHaveAccessibleName(/\S/);
		await expect.poll(() => opacity(button)).toBeCloseTo(0.78);
		await button.hover();
		await expect.poll(() => opacity(button)).toBe(1);
		await button.click();
		await expect(menu).toBeVisible();
		await page.mouse.move(0, 0);
		await expect.poll(() => opacity(button)).toBe(1);
		await page.locator('h1').click();
		await expect(menu).toBeHidden();

		await button.focus();
		await page.keyboard.press('Enter');
		await expect(menu).toBeVisible();
		await page.keyboard.press('Tab');
		await expect(menu.locator(':focus-visible')).toHaveCount(1);
		await page.keyboard.press('Escape');
		await expect(menu).toBeHidden();
		await expect(button).toBeFocused();
		await expect.poll(() => opacity(button)).toBe(1);
	});
}

test('theme and language are independent and survive anchor navigation and back', async ({ page }) => {
	await open(page);
	await chooseTheme(page, 'japanese');
	await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
	await page.locator('#theme-toggle').click();
	const menu = page.locator('#theme-menu');
	await expect(menu.locator('[data-theme-choice]')).toHaveCount(themes.length);
	await expect(menu.locator('[aria-pressed=true]')).toHaveAttribute('data-theme-choice', 'japanese');
	await expect(menu.getByRole('button', { name: 'Nihon', exact: true })).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('Escape');
	await page.evaluate(() => { location.hash = 'pareto'; });
	await page.locator('#language-toggle').click();
	await expect(page.locator('#language-menu [aria-current=page]')).toHaveAttribute('hreflang', 'pt-BR');
	await page.locator('#language-menu a[hreflang="zh-Hant"]').click();
	await expect(page).toHaveURL('/zh-hant/#pareto');
	await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'japanese');
	await page.goBack();
	await expect(page).toHaveURL('/#pareto');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'japanese');
});

for (const mode of ['invalid', 'blocked']) {
	test(`${mode} local storage does not prevent countdown or theme selection`, async ({ page }) => {
		await page.addInitScript(mode => {
			if (mode === 'invalid') localStorage.setItem('theme', 'sepia');
			else Object.defineProperty(window, 'localStorage', {
				get() { throw new DOMException('Storage disabled', 'SecurityError'); },
			});
		}, mode);
		await open(page);
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
		await chooseTheme(page, 'dark');
		await page.clock.runFor(1000);
		await expectTime(page, '128', '09', '36', '23');
	});
}

test('hiding the clock stops movement and restores current values on return', async ({ page }) => {
	await open(page, { theme: 'flip' });
	await page.locator('#theme-toggle').click();
	await page.locator('#hide-clock').check();
	await page.clock.runFor(3000);
	await expect(page.locator('.count')).toBeHidden();
	await expect(page.locator('.count [data-face] > *')).toHaveCount(0);
	await page.locator('#hide-clock').uncheck();
	await expect(page.locator('.count')).toBeVisible();
	await expectTime(page, '128', '09', '36', '21');
});

test.describe('static localized documents', () => {
	test.use({ javaScriptEnabled: false });
	for (const [path, lang] of Object.entries(locales)) {
		test(`${lang} has reciprocal links and a readable schedule without scripting`, async ({ page }) => {
			const response = await page.goto(path);
			expect(response.status()).toBe(200);
			await expect(page.locator('html')).toHaveAttribute('lang', lang);
			const labels = estimates[lang];
			await expect(page.locator('#deadline')).toContainText('2027');
			await expect(page.locator('.countdown .estimate-badge')).toContainText(labels.badge);
			await expect(page.locator('#status')).toHaveText(labels.notice);
			await expect(page.locator('#status')).toBeVisible();
			await expect(page.locator('.schedule')).toContainText(labels.rationale);
			const cards = page.locator('.exam-days > *');
			await expect(cards).toHaveCount(2);
			for (const card of await cards.all()) await expect(card).toContainText(labels.tentative);
			await expect(page.locator('.schedule tr')).toHaveCount(6);
			for (const row of (await page.locator('.schedule tr').all()).slice(0, 4)) {
				await expect(row.locator('th')).toHaveText(labels.tentative);
				await expect(row.locator('time')).toHaveCount(0);
			}
			const sessionDates = page.locator('.schedule tr time');
			await expect(sessionDates).toHaveCount(2);
			await expect(page.locator('.schedule tr th').filter({ hasText: labels.tentative })).toHaveCount(6);
			await expect(sessionDates.first()).toHaveAttribute('datetime', '2027-11-07');
			await expect(sessionDates.last()).toHaveAttribute('datetime', '2027-11-14');
			await expect(page.locator('footer')).toContainText('2020–2027');
			await expect(page.locator('#table-metadata-before-exam')).toBeVisible();
			await expect(page.locator('#pareto')).toBeVisible();
			await expect(page.locator('#guides')).toBeVisible();
			await page.locator('#language-toggle').click();
			const links = page.locator('#language-menu a[hreflang]');
			await expect(links).toHaveCount(9);
			const entries = await links.evaluateAll(nodes => nodes.map(node => [
				new URL(node.href).pathname, node.hreflang, node.textContent.trim(),
			]));
			expect(Object.fromEntries(entries)).toEqual(locales);
			expect(entries.map(([, , name]) => name)).toEqual(expect.arrayContaining([
				'Português (Brasil)', 'Español (Latinoamérica)', 'Español (España)', 'English',
				'Français', '日本語', '简体中文', '繁體中文', '한국어',
			]));
		});
	}
});

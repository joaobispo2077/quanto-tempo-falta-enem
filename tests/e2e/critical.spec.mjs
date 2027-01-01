import { test, expect, deadline, open, expectTime, chooseTheme } from './site.mjs';
import { checkLayout } from './layout.mjs';
import { page as renderPage } from '../../scripts/site.mjs';
import historical from '../fixtures/2026.json' with { type: 'json' };
import study from '../../content/study/pt-BR.json' with { type: 'json' };
import estimates from '../../content/estimate.json' with { type: 'json' };

const officialDeadline = Date.UTC(2026, 10, 8, 16);
const officialPage = renderPage('pt-BR', study, { ...historical, mode: 'official', edition: 2026 });
const motivation = 'Você ainda tem tempo. Use cada dia com sabedoria. 💪';

async function expectOfficialTime(page, ...values) {
	await expect(page.locator('.count')).toHaveAttribute('data-state', 'active');
	await expect(page.locator('#days, #hours, #minutes, #seconds')).toHaveText(values);
}

for (const timezoneId of ['America/Sao_Paulo', 'America/Manaus', 'UTC', 'Asia/Tokyo']) {
	test.describe(timezoneId, () => {
		test.use({ timezoneId });
		test('the 2027 estimate survives New Year and never announces closed gates', async ({ page }) => {
			await open(page, { now: Date.parse('2027-01-01T02:59:59Z') });
			await expect(page.locator('html')).toHaveAttribute('data-edition-mode', 'estimate');
			await expect(page.locator('#deadline')).toHaveAttribute('datetime', '2027-11-07T13:00:00-03:00');
			await expect(page.getByRole('status')).toContainText(estimates['pt-BR'].notice);
			await expect(page.locator('.quote')).toHaveText(motivation);
			await expect(page.locator('.quote')).toHaveCSS('font-style', 'italic');
			await expectTime(page, '310', '13', '00', '01');
			await page.clock.runFor(1000);
			await expectTime(page, '310', '13', '00', '00');
			await page.clock.setSystemTime(new Date(deadline - 1));
			await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
			await expectTime(page, '00', '00', '00', '01');
			await page.clock.runFor(1);
			await expect(page.locator('.count')).toHaveAttribute('data-state', 'pending');
			await expect(page.getByRole('status')).toHaveText('Aguardando o Inep divulgar a próxima data.');
			await expect(page.locator('#days, #hours, #minutes, #seconds')).toHaveText(['--', '--', '--', '--']);
			await page.clock.fastForward(7 * 86_400_000);
			await page.reload();
			await expect(page.locator('.count')).toHaveAttribute('data-state', 'pending');
			await expect(page.getByRole('status')).toHaveText('Aguardando o Inep divulgar a próxima data.');
		});

		test('official gate deadline across time zones, tab resume and second exam day', async ({ page }) => {
			await page.route('/', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: officialPage }));
			await open(page, { now: officialDeadline - 128 * 86_400_000 });
			await expect(page.locator('html')).toHaveAttribute('data-edition-mode', 'official');
			await expect(page.locator('.estimate-badge')).toHaveCount(0);
			await expect(page.locator('.quote')).toHaveText(motivation);
			await expectOfficialTime(page, '128', '00', '00', '00');
			const status = page.getByRole('status');
			await expect(status).toBeEmpty();
			await expect(page.getByRole('timer')).toHaveAttribute('aria-live', 'off');
			await expect(page.locator('.count [data-face][aria-hidden=true]')).toHaveCount(4);
			const date = await page.locator('time#deadline').getAttribute('datetime');
			expect(Date.parse(date)).toBe(officialDeadline);

			await page.clock.setSystemTime(new Date(officialDeadline - 86_400_000));
			await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
			await expectOfficialTime(page, '01', '00', '00', '00');
			await page.clock.runFor(1000);
			await expectOfficialTime(page, '00', '23', '59', '59');
			await page.clock.fastForward(82_799_000);
			await expectOfficialTime(page, '00', '01', '00', '00');
			await page.clock.runFor(1000);
			await expectOfficialTime(page, '00', '00', '59', '59');
			await page.clock.fastForward(3_598_000);
			await page.clock.runFor(999);
			await expectOfficialTime(page, '00', '00', '00', '01');
			await page.clock.runFor(1);

			const timer = page.locator('.count');
			await expect(timer).toHaveAttribute('data-state', 'closed');
			await expect(status).toContainText('Os portões do 1º dia já fecharam.');
			await expect(page.locator('.quote')).toHaveText('Respire. Um dia de cada vez. 💪');
			await page.clock.fastForward(7 * 86_400_000);
			await expect(timer).toHaveAttribute('data-state', 'closed');
			await expect(page.locator('#days, #hours, #minutes, #seconds')).toHaveText(['00', '00', '00', '00']);
			await page.reload();
			await expect(timer).toHaveAttribute('data-state', 'closed');
		});
	});
}

test.describe('small screens', () => {
	test.use({ viewport: { width: 360, height: 800 }, hasTouch: true });
	test('tapping preferences and reading Japanese in a non-Japanese theme', async ({ page }) => {
		await open(page);
		await checkLayout(page, { path: '/', lang: 'pt-BR', theme: 'light', width: 360, height: 800 });
		await page.locator('#theme-toggle').tap();
		await page.locator('[data-theme-choice="dark"]').tap();
		await page.locator('#language-toggle').tap();
		await page.locator('#language-menu a[hreflang="ja"]').tap();
		await expect(page).toHaveURL('/ja/');
		await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	});

	test('participant link opens its exact destination on tap', async ({ page, context }) => {
		const url = 'https://enem.inep.gov.br/participante/';
		await open(page);
		await context.route(url, route => route.fulfill({ body: 'Participant' }));
		const request = context.waitForEvent('request', request => request.url() === url && request.isNavigationRequest());
		await page.locator(`a[href="${url}"]`).first().tap();
		await request;
	});
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });
	test('deadline, schedule, sources, examples and language links are available', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('time#deadline[datetime]')).toBeVisible();
		const notice = 'Essa é uma estimativa. O Inep ainda não divulgou as datas oficiais do ENEM 2027.';
		await expect(page.getByRole('status')).toHaveText(notice);
		await expect(page.locator('.schedule .intro strong')).toHaveText(notice);
		await expect(page.locator('.countdown')).not.toContainText(/portões/i);
		await expect(page.locator('.quote')).toHaveText(motivation);
		await expect(page.locator('.quote')).toHaveCSS('font-style', 'italic');
		await expect(page.locator('#table-metadata-before-exam')).toBeVisible();
		await expect(page.locator('a[href="https://g1.globo.com/educacao/enem/"]').first()).toBeVisible();
		await expect(page.locator('#feynman')).toBeVisible();
		await expect(page.getByText(/Kant/).first()).toBeVisible();
		await expect(page.locator('#theme-toggle')).toBeHidden();
		await page.locator('#language-toggle').click();
		await page.locator('#language-menu a[hreflang="es-419"]').click();
		await expect(page).toHaveURL('/es-419/');
		await expect(page.locator('html')).toHaveAttribute('lang', 'es-419');
	});
});

test('reduced motion preserves the minute change and theme switching', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await open(page, { theme: 'flip', now: deadline - 2_160_000 });
	await expectTime(page, '00', '00', '36', '00');
	await page.clock.runFor(1000);
	await expectTime(page, '00', '00', '35', '59');
	await expect(page.locator('.count [data-face]')).toHaveCount(4);
	expect(await page.locator('.count').evaluate(timer => timer.getAnimations({ subtree: true }).length)).toBe(0);
	await chooseTheme(page, 'digital');
	await page.clock.runFor(1000);
	await expectTime(page, '00', '00', '35', '58');
	expect(await page.locator('.count').evaluate(timer => timer.getAnimations({ subtree: true }).length)).toBe(0);
});

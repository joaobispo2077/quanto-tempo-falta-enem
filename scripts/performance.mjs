import exam from '../content/exam.json' with { type: 'json' };
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { locales, themes, start } from '../tests/e2e/site.mjs';

const budgetBytes = 250 * 1024;
const sampleMs = 5000;
const viewport = { width: 390, height: 844 };
const deviceScaleFactor = 3;

// Shared by both audits. Never attach to a developer's running browser or server.
export async function auditSite(defaultPort, args, run) {
	const port = process.env.PORT || String(defaultPort);
	const origin = `http://127.0.0.1:${port}`;
	const server = spawn(process.execPath, ['scripts/serve.mjs'], {
		env: { ...process.env, PORT: port },
		stdio: ['ignore', 'pipe', 'inherit'],
		windowsHide: true,
	});
	let browser;
	try {
		const [ready] = await Promise.race([
			once(server.stdout, 'data', { signal: AbortSignal.timeout(10000) }),
			once(server, 'exit').then(([code]) => { throw Error(`Server exited (${code})`); }),
		]);
		if (!ready.toString().includes(origin)) throw Error(`Unexpected server: ${ready}`);
		const executablePath = chromium.executablePath();
		browser = await chromium.launch({
			...(existsSync(executablePath) ? { executablePath } : { channel: 'chrome' }),
			// Lighthouse should test the page's own back/forward-cache eligibility.
			ignoreDefaultArgs: ['--disable-back-forward-cache'],
			// Loopback bypasses the proxy. Block both DNS and direct third-party IPs.
			args: [
				'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
				'--proxy-server=http://blocked.invalid',
				...args,
			],
		});
		await mkdir('reports', { recursive: true });
		await run(browser, origin);
	} finally {
		server.kill();
		await browser?.close();
	}
}

async function sample(context, origin, path, locale, theme) {
	const page = await context.newPage();
	// CDP interception preserves Chromium's HTTP cache. Playwright routing disables it.
	const cdp = await context.newCDPSession(page);
	const errors = [];
	const requests = new Map();
	await cdp.send('Network.enable');
	await cdp.send('Fetch.enable');
	cdp.on('Fetch.requestPaused', async ({ requestId, request }) => {
		const url = new URL(request.url);
		if (url.origin === origin) {
			await cdp.send('Fetch.continueRequest', { requestId });
		} else if (url.origin === 'https://www.googletagmanager.com' && url.pathname === '/gtag/js') {
			await cdp.send('Fetch.fulfillRequest', {
				requestId, responseCode: 200, body: '',
				responseHeaders: [{ name: 'Content-Type', value: 'application/javascript' }],
			});
		} else {
			errors.push(`Unexpected request: ${url.href}`);
			await cdp.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' });
		}
	});
	cdp.on('Network.webSocketCreated', ({ url }) => errors.push(`Unexpected WebSocket: ${url}`));
	cdp.on('Network.requestWillBeSent', ({ requestId, request, redirectResponse }) => {
		if (redirectResponse) errors.push(`Unexpected redirect: ${redirectResponse.url}`);
		const url = new URL(request.url);
		if (url.origin === origin) requests.set(requestId, { path: url.pathname });
	});
	cdp.on('Network.responseReceived', ({ requestId, response }) => {
		if (requests.has(requestId) && response.status >= 400) errors.push(`${response.status} ${response.url}`);
	});
	cdp.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
		const resource = requests.get(requestId);
		if (resource) resource.bytes = encodedDataLength;
	});
	page.on('pageerror', error => errors.push(error.message));
	await page.clock.install({ time: new Date(start) });
	await page.goto(origin + path, { waitUntil: 'commit' });
	await wait(sampleMs);
	const active = await page.evaluate(() => {
		const { lang, dataset } = document.documentElement;
		return { lang, theme: dataset.theme, state: document.querySelector('.count')?.dataset.state };
	});
	if (active.lang !== locale || active.theme !== theme || active.state !== (exam.mode === 'estimate' ? 'estimate' : 'active')) {
		errors.push(`Unexpected page state: ${JSON.stringify(active)}`);
	}
	const resources = [...requests.values()];
	if (!resources.some(resource => resource.path === path)) errors.push('Missing document');
	for (const resource of resources) {
		if (!Number.isFinite(resource.bytes)) errors.push(`Incomplete request: ${resource.path}`);
	}
	const bytes = resources.reduce((total, resource) => total + (resource.bytes ?? 0), 0);
	if (bytes > budgetBytes) errors.push(`${bytes} bytes exceeds ${budgetBytes}`);
	await page.close();
	return { bytes, resources, errors };
}

async function measure(browser, origin, { path, locale, theme }) {
	const context = await browser.newContext({
		viewport, deviceScaleFactor, isMobile: true, hasTouch: true, locale,
		timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block',
	});
	try {
		await context.addInitScript(value => localStorage.setItem('theme', value), theme);
		const cold = await sample(context, origin, path, locale, theme);
		const warm = await sample(context, origin, path, locale, theme);
		const errors = [...cold.errors, ...warm.errors];
		console.log(`${locale} ${theme}: ${cold.bytes} cold / ${warm.bytes} warm (bytes)`);
		if (errors.length) {
			console.error(errors);
			process.exitCode = 1;
		}
		return { path, locale, theme, cold, warm };
	} finally {
		await context.close();
	}
}

if (import.meta.main) {
	await auditSite(4175, [], async (browser, origin) => {
		const fullMatrix = process.env.FULL_MATRIX === '1';
		const cases = Object.entries(locales).flatMap(([path, locale]) =>
			(fullMatrix || path === '/' ? themes : ['light']).map(theme => ({ path, locale, theme })));
		const results = [];
		for (let i = 0; i < cases.length; i += 4) {
			const batch = cases.slice(i, i + 4);
			results.push(...await Promise.all(batch.map(item => measure(browser, origin, item))));
		}
		const report = { viewport, deviceScaleFactor, budgetBytes, sampleMs, fullMatrix, results };
		const maximum = Math.max(...results.flatMap(({ cold, warm }) => [cold.bytes, warm.bytes]));
		console.log(`Largest transfer: ${(maximum / 1024).toFixed(1)} / ${budgetBytes / 1024} KiB`);
		await writeFile('reports/performance.json', JSON.stringify(report, null, 2) + '\n');
	});
}

import lighthouse from 'lighthouse';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { auditSite } from './performance.mjs';

// Chromium needs a debugging port separate from the static site's HTTP port.
const socket = createServer().listen(0, '127.0.0.1');
await once(socket, 'listening');
const { port } = socket.address();
await socket[Symbol.asyncDispose]();

const flags = [
	`--remote-debugging-port=${port}`,
	'--remote-debugging-address=127.0.0.1',
];

await auditSite(4176, flags, async (browser, origin) => {
	const url = origin + '/';
	const runs = [];
	let settings;
	for (let i = 0; i < 3; i++) {
		const { lhr } = await lighthouse(url, {
			port,
			formFactor: 'mobile',
			logLevel: 'error',
			output: 'json',
			blockedUrlPatterns: ['https://*', 'wss://*'],
		});
		if (lhr.runtimeError) throw Error(lhr.runtimeError.message);
		if (lhr.finalDisplayedUrl !== url) throw Error(`Unexpected page: ${lhr.finalDisplayedUrl}`);
		const external = lhr.audits['network-requests'].details.items.find(item =>
			/^https?:/.test(item.url) && new URL(item.url).origin !== origin && item.transferSize > 0);
		if (external) throw Error(`Unexpected transfer: ${external.url}`);
		const { screenEmulation, throttlingMethod } = lhr.configSettings;
		settings = { lighthouse: lhr.lighthouseVersion, chrome: browser.version(), screenEmulation, throttlingMethod };
		const scores = Object.fromEntries(Object.entries(lhr.categories).map(([key, category]) =>
			[key, Math.round(category.score * 100)]));
		const findings = Object.values(lhr.audits)
			.filter(audit => audit.scoreDisplayMode === 'binary' && audit.score === 0)
			.map(({ id, title, details }) => ({
				id, title,
				selectors: details?.items?.map(item => item.node?.selector).filter(Boolean),
			}));
		const metrics = {
			fcpMs: lhr.audits['first-contentful-paint'].numericValue,
			lcpMs: lhr.audits['largest-contentful-paint'].numericValue,
			speedIndexMs: lhr.audits['speed-index'].numericValue,
			tbtMs: lhr.audits['total-blocking-time'].numericValue,
			cls: lhr.audits['cumulative-layout-shift'].numericValue,
		};
		if (!Object.values(metrics).every(Number.isFinite)) throw Error('Incomplete Lighthouse run');
		runs.push({ scores, metrics, findings, warnings: lhr.runWarnings });
		console.log(`Mobile Lighthouse ${i + 1}/3`, scores);
	}

	function medians(group) {
		return Object.fromEntries(Object.keys(runs[0][group]).map(key => {
			const values = runs.map(run => run[group][key]).sort((a, b) => a - b);
			return [key, values[1]];
		}));
	}
	const median = { scores: medians('scores'), metrics: medians('metrics') };
	console.log('Mobile medians', median);
	const report = { url, locale: 'pt-BR', settings, median, runs };
	await writeFile('reports/lighthouse.json', JSON.stringify(report, null, 2) + '\n');
});

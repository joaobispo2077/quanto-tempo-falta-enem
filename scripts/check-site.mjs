import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import exam from '../content/exam.json' with { type: 'json' };
import estimates from '../content/estimate.json' with { type: 'json' };
import links from '../content/links.json' with { type: 'json' };
import ui from '../content/ui.json' with { type: 'json' };
import { base, books, route } from './site.mjs';

const languages = ['pt-BR', 'es-419', 'es-ES', 'en', 'fr', 'ja', 'zh-Hans', 'zh-Hant', 'ko'];
const methods = ['feynman', 'pomodoro', 'pareto'];
const paths = languages.map(route);
const urls = paths.map(path => base + path);
const budget = 25 * 1024;
const files = {};
const pages = {};
const read = file => readFileSync('dist/' + file, 'utf8');

assert.deepEqual(new Set(Object.keys(ui)), new Set(languages));
assert.deepEqual(new Set(Object.keys(estimates)), new Set(languages));
assert(['estimate', 'official'].includes(exam.mode), 'Unknown deadline mode');
assert.equal(String(exam.edition), exam.gate.slice(0, 4));
assert.equal(new Set(Object.values(links)).size, 20);
assert.equal(books.length, 10);
const allowed = [
	...paths.map(path => path.slice(1) + 'index.html'),
	'styles.css', 'countdown.js', 'sitemap.xml', 'robots.txt',
	...['cantata', 'roboto', 'motivation'].flatMap(name => [`assets/fonts/${name}.woff2`, `assets/fonts/${name}-license.txt`]),
	...['regions.svg', 'icon.png', 'share.jpg', 'study-800.webp', 'study-1280.webp', 'study-1920.webp',
		'fuji-390.svg', 'fuji-768.svg', 'fuji-1440.svg', ...methods.flatMap(name => [name + '-720.webp', name + '-480.webp']),
		...books.map(name => 'books/' + name + '.webp')].map(name => 'assets/img/' + name),
];

// Check each directory before descending, including dist itself. Never follow symlinks.
function inventory(prefix = '') {
	const dir = 'dist/' + prefix;
	assert(lstatSync(dir.replace(/\/$/, '')).isDirectory(), `Expected a real directory at ${dir}`);
	const children = allowed.filter(file => file.startsWith(prefix)).map(file => file.slice(prefix.length).split('/')[0]);
	const entries = readdirSync(dir).sort();
	assert.deepEqual(entries, [...new Set(children)].sort(), `Unexpected contents of ${dir}`);
	for (const name of entries) {
		const file = prefix + name;
		if (!allowed.includes(file)) {
			inventory(file + '/');
			continue;
		}
		const stat = lstatSync('dist/' + file);
		assert(stat.isFile() && stat.size > 0, `Expected a non-empty regular file at dist/${file}`);
		const bytes = readFileSync('dist/' + file);
		files[file] = { bytes: bytes.length, sha256: hash('sha256', bytes) };
		if (/\.(html|css|js)$/.test(file)) files[file].gzipBytes = gzipSync(bytes).length;
	}
}

// Only the controlled static markup emitted by site.mjs is inspected here.
// Browser tests verify the rendered DOM and interaction states.
const normalize = text => text.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const textOf = html => normalize(html.replace(/<[^>]*>/g, ' '));
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)].map(([, key, , value]) => [key, value]));
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}(?=[\\s>])[^>]*>`, 'gi'))].map(([tag]) => attrs(tag));
const blocks = (html, name) => [...html.matchAll(new RegExp(`<${name}(?=[\\s>])([^>]*)>(.*?)</${name}>`, 'gis'))]
	.map(([, tag, body]) => ({ ...attrs(tag), body }));

function one(items, label) {
	assert.equal(items.length, 1, `Expected one ${label}`);
	return items[0];
}

function checkHead(html, lang, u, url) {
	const root = one(tags(html, 'html'), 'html');
	assert.equal(root.lang, lang);
	assert.equal(root['data-edition-mode'], exam.mode);
	const head = one(blocks(html, 'head'), 'head').body;
	const title = u.title.replace('\n', /^(ja|zh)/.test(lang) ? '' : ' ');
	assert.equal(textOf(one(blocks(head, 'title'), 'title').body), normalize(title));
	const meta = tags(head, 'meta');
	const value = key => one(meta.filter(tag => (key.startsWith('og:') ? tag.property : tag.name) === key), key).content;
	assert.equal(one(meta.filter(tag => tag.charset), 'charset').charset.toLowerCase(), 'utf-8');
	assert.match(value('viewport'), /width\s*=\s*device-width/);
	const description = value('description');
	assert(description?.includes('ENEM') && description.includes(exam.gate.slice(0, 4)), 'Missing localized description or exam year');
	if (exam.mode === 'estimate') assert.equal(description, estimates[lang].description);
	assert(!meta.some(tag => /noindex|none/i.test(tag.content) && /robots|bot/i.test(tag.name)), 'Indexing disabled');
	const image = base + '/assets/img/share.jpg';
	for (const [key, expected] of Object.entries({
		'og:type': 'website', 'og:url': url, 'og:image:width': '1200', 'og:image:height': '630',
		'twitter:card': 'summary_large_image',
	})) assert.equal(value(key), expected, key);
	for (const prefix of ['og:', 'twitter:']) {
		for (const [key, expected] of Object.entries({ title, description, image, 'image:alt': u.image })) {
			assert.equal(value(prefix + key), expected, prefix + key);
		}
	}
	const links = tags(head, 'link');
	assert.equal(one(links.filter(tag => tag.rel === 'canonical'), 'canonical URL').href, url);
	assert(links.some(tag => tag.rel === 'stylesheet' && tag.href === '/styles.css'), 'Missing stylesheet');
	assert(links.some(tag => tag.rel === 'icon' && tag.href === '/assets/img/icon.png'), 'Missing icon');
	assert(tags(head, 'script').some(tag => tag.src === '/countdown.js' && tag.type === 'module'), 'Missing countdown module');
	const alternates = links.filter(tag => tag.rel === 'alternate').map(tag => [tag.hreflang, tag.href]);
	const expected = languages.map((l, i) => [l === 'es-419' ? 'es' : l, urls[i]]);
	assert.deepEqual(alternates.sort(), [...expected, ['x-default', base + '/']].sort(), 'Missing reciprocal hreflang');
	const schema = one(blocks(head, 'script').filter(tag => tag.type === 'application/ld+json'), 'JSON-LD');
	const data = JSON.parse(schema.body);
	for (const [key, required] of Object.entries({
		'@context': 'https://schema.org', '@type': 'WebPage', name: title, url, description, inLanguage: lang, image,
	})) assert.equal(data[key], required, `JSON-LD ${key}`);
}

function checkContent(html, lang, u) {
	const s = JSON.parse(readFileSync(`content/study/${lang}.json`, 'utf8'));
	const body = one(blocks(html, 'body'), 'body').body.replace(/<(script|template)\b[^>]*>.*?<\/\1>/gis, '');
	const text = textOf(body);
	assert.equal(textOf(one(blocks(body, 'h1'), 'h1').body), normalize(u.title));
	const ids = tags(body, '[a-z][\\w-]*').map(tag => tag.id).filter(Boolean);
	assert.equal(ids.length, new Set(ids).size, 'Duplicate IDs');
	for (const id of ['days', 'hours', 'minutes', 'seconds', ...methods, 'biology', 'physics', 'math']) {
		assert(ids.includes(id), `Missing #${id}`);
	}
	const anchors = blocks(body, 'a');
	for (const [i, id] of ['biology', 'physics', 'math'].entries()) {
		const link = one(anchors.filter(tag => tag.href === '#' + id), id);
		assert.equal(textOf(link.body), normalize(s.subjects[i]), id);
	}
	for (const { src } of tags(body, 'img')) {
		assert(src?.startsWith('/') && files[src.slice(1)], `Missing local image ${src}`);
	}
	const external = anchors.filter(tag => tag.href?.startsWith('https://'));
	assert.deepEqual(external.map(tag => tag.href).sort(), Object.values(links).sort(), 'Incorrect external destinations');
	for (const { href } of anchors) {
		assert(paths.includes(href) || href.startsWith('https://') || (href.startsWith('#') && ids.includes(href.slice(1))), `Broken link ${href}`);
	}
	for (const l of languages) {
		const item = one(anchors.filter(tag => tag.hreflang === l), `language link ${l}`);
		assert.equal(item.href, route(l));
		assert.equal(item['aria-current'] === 'page', l === lang);
	}
	const times = blocks(body, 'time');
	assert.equal(one(times.filter(tag => tag.id === 'deadline'), 'deadline').datetime, exam.gate);
	assert(textOf(one(blocks(body, 'footer'), 'footer').body).includes('2020–2027'));
	const estimate = exam.mode === 'estimate' && estimates[lang];
	if (estimate) {
		const hero = blocks(body, 'section').find(tag => tag.class === 'countdown');
		const schedule = blocks(body, 'section').find(tag => tag.id === 'table-metadata-before-exam');
		for (const label of [estimate.badge, estimate.estimatedGate, estimate.notice]) {
			assert(textOf(hero.body).includes(normalize(label)), `Missing estimate notice in countdown: ${label}`);
		}
		for (const label of [estimate.notice, estimate.rationale, estimate.scheduleInfo]) {
			assert(textOf(schedule.body).includes(normalize(label)), `Missing schedule explanation: ${label}`);
		}
		for (const label of [u.start, u.closed]) {
			assert(!text.includes(normalize(label)), `Unexpected official status in estimate: ${label}`);
		}
		for (const day of [exam.gate.slice(0, 10), exam.second]) {
			assert.equal(times.filter(tag => tag.datetime === day).length, 2, 'Expected the exam date in its card and table row');
		}
	}
	const rows = blocks(body, 'tr').map(({ body }) => ({
		label: textOf(one(blocks(body, 'td'), 'schedule label').body),
		dateText: textOf(one(blocks(body, 'th'), 'schedule date').body),
		dates: tags(body, 'time').map(tag => tag.datetime),
	}));
	assert.equal(rows.length, 6);
	for (const [label, dates] of [
		...['waiver', 'result', 'appeals', 'registration'].map(key => [u[key], exam[key]]),
		[`${u.day} · ${u.firstSubjects}`, [exam.gate.slice(0, 10)]], [`${u.next} · ${u.secondSubjects}`, [exam.second]],
	]) {
		const row = one(rows.filter(row => row.label === normalize(label)), label);
		assert.deepEqual(row.dates, dates, label);
		if (estimate) assert(row.dateText.includes(estimate.tentative), `Missing tentative date warning for ${label}`);
	}
	assert.equal(s.methods.length, 3);
	assert.equal(s.subjects.length, 3);
	assert.equal(s.books.length, 10);
	for (const method of s.methods) {
		assert.equal(method.examples.length, 4, method.title);
		for (const item of [method.title, method.description, ...method.ai, ...method.benefits, ...method.examples.flat()]) {
			assert(text.includes(normalize(item)), `Missing static content in ${method.title}: ${item.slice(0, 48)}`);
		}
	}
	const clockLabels = estimate ? [] : [u.gate, u.start, u.duration];
	assert([u.quote, u.rest].some(label => text.includes(normalize(label))), 'Missing motivational phrase');
	for (const label of [...u.units, ...clockLabels, s.disclaimer, ...s.subjects]) {
		assert(text.includes(normalize(label)), `Missing static content: ${label}`);
	}
	for (const [i, book] of books.entries()) {
		const anchor = one(external.filter(tag => tag.href === links[book]), book);
		assert(anchor.rel?.split(/\s+/).includes('sponsored'), book);
		assert.equal(one(tags(anchor.body, 'img'), book).src, `/assets/img/books/${book}.webp`);
		for (const label of s.books[i]) assert(textOf(anchor.body).includes(normalize(label)), book);
	}
}

inventory();
for (const [, path] of read('styles.css').matchAll(/url\(\s*["']?([^"')\s]+)/g)) {
	assert(path.startsWith('/') && files[path.slice(1)], `Missing CSS asset ${path}`);
}
const robots = read('robots.txt').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
assert.deepEqual(robots, ['User-agent: *', 'Allow: /', `Sitemap: ${base}/sitemap.xml`]);
const sitemap = one(blocks(read('sitemap.xml'), 'urlset'), 'sitemap');
assert.equal(sitemap.xmlns, 'http://www.sitemaps.org/schemas/sitemap/0.9');
const locations = blocks(sitemap.body, 'url').map(tag => textOf(one(blocks(tag.body, 'loc'), 'loc').body));
assert.deepEqual(locations.sort(), [...urls].sort(), 'Incorrect sitemap URLs');

for (const [i, lang] of languages.entries()) {
	const file = paths[i].slice(1) + 'index.html';
	const html = read(file).replace(/<!--.*?-->/gs, '');
	const gzipBytes = files[file].gzipBytes + files['styles.css'].gzipBytes + files['countdown.js'].gzipBytes;
	console.log(`${paths[i]} ${gzipBytes}/${budget} bytes gzip`);
	assert(gzipBytes <= budget, `${file} exceeds the 25 KiB gzip budget`);
	checkHead(html, lang, ui[lang], urls[i]);
	checkContent(html, lang, ui[lang]);
	pages[paths[i]] = { lang, gzipBytes };
}
mkdirSync('reports', { recursive: true });
const manifest = { sha: process.env.GITHUB_SHA ?? null, files, pages };
writeFileSync('reports/manifest.json', JSON.stringify(manifest, null, 2) + '\n');
console.log(`Verified ${allowed.length} public files and ${languages.length} locales`);

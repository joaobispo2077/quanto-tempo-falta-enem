import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { base, books, locales, page, route } from './site.mjs';

function write(path, text) {
	mkdirSync(dirname('dist/' + path), { recursive: true });
	writeFileSync('dist/' + path, text);
}

for (const lang of locales) {
	const study = JSON.parse(readFileSync(`content/study/${lang}.json`, 'utf8'));
	const html = page(lang, study);
	write(route(lang).slice(1) + 'index.html', html);
	if (lang === 'pt-BR' && process.argv.includes('--sync')) writeFileSync('index.html', html);
}

const entries = locales.map(lang => `  <url><loc>${base}${route(lang)}</loc></url>`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`);

const images = ['regions.svg', 'icon.png', 'share.jpg', 'study-800.webp', 'study-1280.webp', 'study-1920.webp',
	'fuji-390.svg', 'fuji-768.svg', 'fuji-1440.svg', 'feynman-720.webp', 'pomodoro-720.webp', 'pareto-720.webp',
	...['feynman', 'pomodoro', 'pareto'].map(name => name + '-480.webp'), ...books.map(book => 'books/' + book + '.webp')];
for (const file of ['styles.css', 'countdown.js', ...images.map(name => 'assets/img/' + name)]) {
	cpSync(file, 'dist/' + file);
}

cpSync('assets/fonts/motivation.woff2', 'dist/assets/fonts/motivation.woff2');
cpSync('assets/fonts/motivation-license.txt', 'dist/assets/fonts/motivation-license.txt');
for (const [name, pkg, file] of [
	['cantata', '@fontsource/cantata-one', 'cantata-one-latin-400-normal'],
	['roboto', '@fontsource-variable/roboto', 'roboto-latin-wght-normal'],
]) {
	const source = 'node_modules/' + pkg;
	cpSync(`${source}/files/${file}.woff2`, `dist/assets/fonts/${name}.woff2`);
	cpSync(`${source}/LICENSE`, `dist/assets/fonts/${name}-license.txt`);
}

console.log(`Built ${locales.length} locales in dist/`);

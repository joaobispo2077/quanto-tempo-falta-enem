// Local HTTP preview of the exact release artifact. Only serve regular files in dist.
import { createServer } from 'node:http';
import { readdirSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml',
	'.txt': 'text/plain', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png',
	'.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const files = new Map();
function add(dir) {
	for (const file of readdirSync('dist' + dir, { withFileTypes: true })) {
		const path = dir + file.name;
		if (file.isDirectory()) add(path + '/');
		if (!file.isFile() || !types[extname(path)]) continue;
		const bytes = readFileSync('dist' + path);
		const etag = '"' + createHash('sha256').update(bytes).digest('hex') + '"';
		const gzip = /\.(html|css|js|svg|txt|xml)$/.test(path) && gzipSync(bytes);
		files.set(path, { bytes, etag, gzip });
	}
}
add('/');
const port = Number(process.env.PORT || 4173);
createServer((req, res) => {
	if (!req.url.startsWith('/') || req.url.startsWith('//')) return res.writeHead(400).end();
	const { pathname, search } = new URL(req.url, 'http://localhost');
	const target = pathname.replace(/\/index\.html$/, '/');
	if ((target !== pathname && files.has(target + 'index.html')) || files.has(pathname + '/index.html')) {
		res.writeHead(308, { Location: (target.endsWith('/') ? target : target + '/') + search }).end();
		return;
	}
	const path = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
	const entry = files.get(path);
	if (!entry) return res.writeHead(404).end('Not found');
	res.setHeader('Content-Type', types[extname(path)]);
	res.setHeader('Cache-Control', path.startsWith('/assets/') ? 'public, max-age=86400' : 'max-age=0, must-revalidate');
	res.setHeader('ETag', entry.etag);
	res.setHeader('Vary', 'Accept-Encoding');
	if (req.headers['if-none-match'] === entry.etag) return res.writeHead(304).end();
	const zipped = entry.gzip && /\bgzip\b/.test(req.headers['accept-encoding']);
	const body = zipped ? entry.gzip : entry.bytes;
	if (zipped) res.setHeader('Content-Encoding', 'gzip');
	res.setHeader('Content-Length', body.length);
	res.end(body);
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));

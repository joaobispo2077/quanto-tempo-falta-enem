import { test, expect, locales } from './site.mjs';

test('localized canonical URLs, crawler files and the social image are served directly', async ({ request }) => {
	for (const path of Object.keys(locales)) {
		const page = await request.get(path, { maxRedirects: 0 });
		expect(page.status()).toBe(200);
		expect(page.headers()['content-type']).toContain('text/html');
		expect(page.headers()['cache-control']).toContain('must-revalidate');
		const duplicate = await request.get(path + 'index.html?ref=check', { maxRedirects: 0 });
		expect(duplicate.status()).toBe(308);
		expect(duplicate.headers().location).toBe(path + '?ref=check');
		if (path !== '/') {
			const bare = await request.get(path.slice(0, -1), { maxRedirects: 0 });
			expect(bare.status()).toBe(308);
			expect(bare.headers().location).toBe(path);
		}
	}
	for (const [path, type] of [['robots.txt', 'text/plain'], ['sitemap.xml', 'application/xml'],
		['assets/img/share.jpg', 'image/jpeg']]) {
		const file = await request.get('/' + path, { maxRedirects: 0 });
		expect(file.status()).toBe(200);
		expect(file.headers()['content-type']).toContain(type);
	}
	for (const path of ['/missing', '/.git/config', '/package.json', '/assets/design/quanto-tempo-falta-enem.figcraft']) {
		expect((await request.get(path)).status()).toBe(404);
	}
});

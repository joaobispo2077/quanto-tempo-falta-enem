import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ui from '../content/ui.json' with { type: 'json' };
import estimates from '../content/estimate.json' with { type: 'json' };
import { page, locales, route, themes } from '../scripts/site.mjs';

const load = lang => JSON.parse(readFileSync(`content/study/${lang}.json`, 'utf8'));
function shape(value) {
	if (Array.isArray(value)) return value.map(shape);
	if (typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]));
	assert.equal(typeof value, 'string');
	assert.ok(value.trim().length && !/TODO|undefined|[<>]/.test(value) && !/lorem ipsum/i.test(value), value);
	return 'text';
}

test('the root preview is the generated pt-BR document', () => {
	assert.equal(readFileSync('index.html', 'utf8').replaceAll('\r\n', '\n'), page('pt-BR', load('pt-BR')),
		'Use npm run update after editing a page or its Portuguese content');
});

test('locales and exam content have parity', () => {
	assert.equal(new Set(locales.map(route)).size, 9);
	const template = shape(load('pt-BR'));
	for (const lang of locales) {
		assert.deepEqual(shape(ui[lang]), shape(ui['pt-BR']), lang);
		assert.deepEqual(shape(estimates[lang]), shape(estimates['pt-BR']), lang);
		assert.deepEqual(shape(load(lang)), template, lang);
		assert.equal(ui[lang].choices.length, themes.length);
		assert.equal(ui[lang].units.length, 4);
		assert.ok(ui[lang].quote.includes('💪') && ui[lang].rest.includes('💪'));
		assert.equal(Intl.getCanonicalLocales(lang)[0], lang);
	}
});

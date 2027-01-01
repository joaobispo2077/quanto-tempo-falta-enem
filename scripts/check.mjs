import { execFileSync } from 'node:child_process';
import { globSync } from 'node:fs';

const modules = globSync(['scripts/**/*.mjs', 'tests/**/*.mjs', 'playwright.config.mjs', 'countdown.js']);
for (const file of modules) execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
console.log(`Checked ${modules.length} JavaScript files`);

// The page asks for everything the first minute needs at once. This list must follow the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { block, files, modules } from '../tools/preload.mjs';

const root = new URL('../', import.meta.url), html = readFileSync(new URL('index.html', root), 'utf8');
test('the list in index.html is up to date', () => assert.ok(html.includes(block()), 'run: node tools/preload.mjs'));
test('everything on it exists', () => { for (const f of [...modules(), ...files()]) assert.ok(existsSync(new URL(f, root)), f); });
test('the bell plate is in the page itself', () => assert.match(html, /<div class="plate">/));

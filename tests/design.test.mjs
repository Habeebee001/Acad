import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
function files(dir) { return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir,e.name)) : [path.join(dir,e.name)]); }
test('platform source is free of pictographic emoji', () => {
 for (const file of files('src').filter(p => /\.tsx?$/.test(p))) assert.equal(/\p{Extended_Pictographic}/u.test(fs.readFileSync(file,'utf8')), false, file);
});
test('shared design includes keyboard access and reduced-motion support', () => {
 const css=fs.readFileSync('src/app/globals.css','utf8');
 assert.match(css, /prefers-reduced-motion/); assert.match(css, /:focus-visible/);
 const layout=fs.readFileSync('src/app/layout.tsx','utf8');
 assert.match(layout, /href="#main-content"/); assert.match(layout, /id="main-content"/);
});

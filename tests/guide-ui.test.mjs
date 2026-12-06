import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('Guide submission automatically uses available Gemini with visible sharing disclosure',()=>{
 const page=readFileSync(new URL('../src/app/guide/page.tsx',import.meta.url),'utf8');
 assert.ok(page.includes('useAI:ai'));
 assert.ok(page.includes('By sending, you share up to 11 recent Guide messages'));
 assert.ok(!page.includes('type="checkbox"'));
 assert.ok(!page.includes('consent'));
});

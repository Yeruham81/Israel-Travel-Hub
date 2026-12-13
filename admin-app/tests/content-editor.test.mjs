import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const context=vm.createContext({document:{querySelectorAll:()=>[]}});
vm.runInContext(readFileSync(new URL('../web/assets/content-editor.js',import.meta.url),'utf8'),context);
test('scope defaults to current and deduplicates pages',()=>{
  const matches=[{page:'/'},{page:'/a/'},{page:'/a/'},{page:'/b/'}];
  const scope=(mode,selected=[])=>Array.from(context.contentScope(matches,'/',mode,selected));
  assert.deepEqual(scope('current',['/a/']),['/']);
  assert.deepEqual(scope('all'),['/','/a/','/b/']);
  assert.deepEqual(scope('selected',['/b/']),['/','/b/']);
});

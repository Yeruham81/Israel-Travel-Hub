import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const context = vm.createContext({document:{querySelectorAll:()=>[]}});
vm.runInContext(readFileSync(new URL('../web/assets/admin-dates.js',import.meta.url),'utf8'),context);
test('display and parsing are day-first, including ambiguous dates',()=>{
  assert.equal(context.adminDateDisplay('2026-05-18'),'18/05/2026');
  assert.equal(context.adminDateDisplay('2026-03-02'),'02/03/2026');
  assert.equal(context.adminDateIso('02/03/2026'),'2026-03-02');
  assert.equal(context.adminDateIso('18/05/2026'),'2026-05-18');
  assert.equal(context.adminDateDisplay(''),'');
  assert.equal(context.adminDateDisplay('2026-12-15T04:00:00Z'),'15/12/2026T04:00:00Z');
});
test('validates calendar dates, leap years and limits',()=>{
  assert.equal(context.adminDateIso('29/02/2024'),'2024-02-29');
  assert.equal(context.adminDateIso('29/02/1900'),null);
  assert.equal(context.adminDateIso('29/02/2000'),'2000-02-29');
  assert.equal(context.adminDateIso('31/04/2026'),null);
  assert.equal(context.adminDateIso('12/18/2026'),null);
  assert.equal(context.adminDateValidation('','', '',false).error,'');
  assert.notEqual(context.adminDateValidation('','', '',true).error,'');
  assert.notEqual(context.adminDateValidation('17/05/2026','2026-05-18','2026-12-15').error,'');
  assert.notEqual(context.adminDateValidation('16/12/2026','2026-05-18','2026-12-15').error,'');
  assert.equal(context.adminDateValidation('18/05/2026','2026-05-18','2026-12-15').iso,'2026-05-18');
});

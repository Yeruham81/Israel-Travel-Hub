import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../web/assets/content-editor.js',import.meta.url),'utf8');
const context=vm.createContext({document:{querySelectorAll:()=>[]}});
vm.runInContext(code,context);

test('literal search and wrap, without regex interpretation',()=>{
  assert.equal(context.contentFindNext('a.b a.b','a.b',3),4);
  assert.equal(context.contentFindNext('a.b a.b','a.b',7),0);
  assert.equal(context.contentFindNext('abc','. ',0),-1);
  assert.equal(context.contentFindNext('abc','',0),-1);
});
test('comparison identifies changed region and handles insertions/deletions',()=>{
  const compare=(a,b)=>JSON.parse(JSON.stringify(context.contentChangedRegion(a,b)));
  assert.equal(compare('same','same'),null);
  assert.deepEqual(compare('a\nb\nc','a\nB\nc'),{start:2,endBefore:2,endAfter:2,before:'b',after:'B'});
  assert.deepEqual(compare('a\nc','a\nb\nc'),{start:2,endBefore:1,endAfter:2,before:'',after:'b'});
  assert.deepEqual(compare('a\nb\nc','a\nc'),{start:2,endBefore:2,endAfter:1,before:'b',after:''});
});
test('local editor changes one selected occurrence, compares text and resets',()=>{
  const nodes=new Map();
  for (const name of ['source','tools','find','replacement','status','diff','next','replace','compare','reset','diff-range','before','after']) {
    nodes.set(name,{value:'',hidden:true,handlers:{},addEventListener(type,fn){this.handlers[type]=fn;}});
  }
  const field=nodes.get('source');
  Object.assign(field,{value:'price 100 and 100',selectionStart:0,selectionEnd:0,readOnly:true,focus(){},
    setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;},
    setRangeText(value,a,b){this.value=this.value.slice(0,a)+value+this.value.slice(b);this.setSelectionRange(a+value.length,a+value.length);}});
  const listeners=new Set();
  context.window={addEventListener:(type)=>listeners.add(type),removeEventListener:(type)=>listeners.delete(type),confirm:()=>true};
  context.initContentEditor({querySelector:s=>nodes.get(s.slice(13,-1))});
  assert.equal(field.readOnly,false);
  nodes.get('find').value='100';nodes.get('replacement').value='<200>';
  nodes.get('replace').handlers.click();
  assert.equal(field.value,'price 100 and 100');
  nodes.get('next').handlers.click();nodes.get('replace').handlers.click();
  assert.equal(field.value,'price <200> and 100');
  assert.ok(listeners.has('beforeunload'));
  nodes.get('compare').handlers.click();
  assert.equal(nodes.get('after').textContent,'price <200> and 100');
  nodes.get('reset').handlers.click();
  assert.equal(field.value,'price 100 and 100');
  assert.ok(!listeners.has('beforeunload'));
});

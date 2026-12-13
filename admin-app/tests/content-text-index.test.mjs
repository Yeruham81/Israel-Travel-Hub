import test from 'node:test';
import assert from 'node:assert/strict';
import {extractText} from '../../scripts/admin/content-text-index.mjs';
test('extract page text in document order without executable or hidden markup',()=>{
  const entries=extractText('<header>Navigation</header><main><h1> Title </h1><p>Adult <strong>₪37</strong></p><script>secret</script><span hidden>hidden</span><svg><text>icon</text></svg></main>');
  assert.deepEqual(entries,[['Navigation','header','shared'],['Title','h1','main'],['Adult','p','main'],['₪37','strong','main']]);
});

import{test}from'node:test';import assert from'node:assert/strict';
import{parseJson}from'../shared/json.ts';import{validateTerms}from'../shared/terms.ts';
test('terms JSON extraction handles fenced objects and fails closed on malformed output',()=>{
  assert.deepEqual(parseJson('```json\n{"totalFee":{"value":3,"quote":"Some long source quotation"}}\n```'),{totalFee:{value:3,quote:'Some long source quotation'}});
  assert.equal(parseJson('Not JSON'),null);assert.equal(parseJson('{bad}'),null);
  assert.equal(validateTerms(parseJson('{"totalFee":{"value":3000,"quote":"An invented source quotation"}}'),'Actual agreement text.').totalFee.value,null);
});

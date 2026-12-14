import{test}from'node:test';import assert from'node:assert/strict';import{termsModelSchema}from'../lib/terms-schema.ts';import{requestSchema}from'../lib/analysis.ts';import{DEMO_PAGES}from'../lib/demo.ts';
test('terms response requires the complete sourced shape rather than treating arbitrary JSON as absent terms',()=>{assert.equal(termsModelSchema.safeParse({foo:'bar'}).success,false);assert.equal(termsModelSchema.safeParse(null).success,false);});
test('server request sanitisation applies even to a direct API caller',()=>{
  const r=requestSchema.parse({pages:[{number:1,text:DEMO_PAGES[0].text+'\u200b\u202e'}],documentName:'Demo',agreementType:'Freelance',jurisdiction:'',perspective:'Freelancer',consent:true});assert.equal(r.pages[0].text,DEMO_PAGES[0].text);
});

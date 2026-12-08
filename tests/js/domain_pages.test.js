const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function load(domain) {
  const context = {window:{}};
  vm.runInNewContext(fs.readFileSync(`src/api/static/domains/${domain}-pages.js`, 'utf8'), context);
  return context.window.CDSSPages;
}
test('each script registers only its domain business pages', () => {
  assert.deepEqual(Object.keys(load('tcm')), ['tcm']);
  assert.deepEqual(Object.keys(load('western')), ['western']);
});
test('TCM empty graph renders into the currently mounted page', async () => {
  let page = {};
  const pages = load('tcm').tcm({resetPagedTables(){}, api:async()=>[],
    panel:(title, body)=>`${title}${body}`, get pageEl(){return page;}});
  await pages.renderTcmGraph();
  assert.match(page.innerHTML, /尚未导入中医知识图谱/);
  const previous = page;
  page = {};
  await pages.renderTcmGraph();
  assert.notEqual(page, previous);
  assert.match(page.innerHTML, /中医图谱/);
});
test('western result renderer handles absence of a result', () => {
  const pages = load('western').western({state:{inferenceResult:null}, $:()=>null});
  assert.doesNotThrow(()=>pages.renderInferenceResult());
});

test('management UI exposes six API-scoped pages', async () => {
  const context = {window:{}};
  vm.runInNewContext(fs.readFileSync('src/api/static/domains/management-pages.js', 'utf8'), context);
  let redirected = false;
  const state = {templateStructureId:'T'};
  const pages = context.window.CDSSManagementPages({state,
    loadExtractionSettings:async()=>{}, renderTemplateStructure:()=>{redirected=true;}});
  assert.equal(Object.keys(pages).length, 6);
  await pages.renderTemplates();
  assert.equal(redirected, true);
});

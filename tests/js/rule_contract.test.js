const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync('src/api/static/domains/rule-contract.js', 'utf8'), context);
const client = context.window.CDSSRuleContract;
test('TCM writes explicit target and reads legacy view', () => {
  const prepared = client.prepare('/api/rules', {json: {rule_id:'T', domain:'tcm', anchor_type:'syndrome', disease_code:'S', conclusion:{diagnosis:'S', formula_code:'F'}}}, 'tcm');
  assert.equal(prepared.path, '/api/domain/rules');
  assert.equal(prepared.options.json.target_code, 'S');
  assert.equal(prepared.options.json.disease_code, undefined);
  assert.equal(prepared.decode(prepared.options.json).disease_code, 'S');
});
test('workflow routes remain on their reviewed endpoints', () => {
  assert.equal(client.prepare('/api/rules/import', {json:{}}, 'tcm').path, '/api/rules/import');
  assert.equal(client.prepare('/api/rules/T/review', {json:{}}, 'tcm').path, '/api/rules/T/review');
});
test('foreign nonempty conclusion is rejected', () => {
  assert.throws(() => client.toContract({conclusion:{formula_code:'F'}}, 'western'), /跨领域/);
});

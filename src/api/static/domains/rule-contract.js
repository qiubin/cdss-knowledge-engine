/* Compatibility at the presentation boundary; persisted targets are explicit. */
(function () {
  const nativePath = /^\/api\/rules(?:\/([^/?]+))?$/;
  const westernOnly = new Set(['treatment_plan_id', 'treatment_name', 'priority', 'treatment_items', 'order_set_ids']);
  const tcmOnly = new Set(['treatment_method_code', 'formula_code', 'formula_name', 'herbs', 'regimen', 'modification_rules', 'modifications', 'course', 'score_threshold']);
  function toContract(rule, domain) {
    const result = { ...rule, domain, target_type: rule.anchor_type || (domain === 'tcm' ? 'syndrome' : 'disease'),
      target_code: rule.disease_code, target_name: rule.disease_name || '', conclusion: { ...rule.conclusion } };
    delete result.anchor_type; delete result.disease_code; delete result.disease_name;
    delete result.conclusion.diagnosis;
    const forbidden = domain === 'tcm' ? westernOnly : tcmOnly;
    for (const key of forbidden) {
      const value = result.conclusion[key];
      if (value != null && value !== '' && !(Array.isArray(value) && !value.length) &&
          !(typeof value === 'object' && !Object.keys(value).length)) throw new Error(`跨领域结论字段：${key}`);
      delete result.conclusion[key];
    }
    return result;
  }
  function toView(rule) {
    if (Array.isArray(rule)) return rule.map(toView);
    if (!rule || !Object.hasOwnProperty.call(rule, 'target_code')) return rule;
    return { ...rule, anchor_type: rule.target_type, disease_code: rule.target_code,
      disease_name: rule.target_name, conclusion: { ...rule.conclusion, diagnosis: rule.target_code } };
  }
  window.CDSSRuleContract = {
    prepare(path, options, domain) {
      const match = nativePath.exec(path);
      const method = options.method || (options.json ? 'POST' : 'GET');
      if (!domain || !match || !['GET', 'POST', 'PUT'].includes(method)) return { path, options, decode: x => x };
      // Collection/single-rule CRUD only. Dedicated workflow endpoints stay intact.
      if (match[1] && ['sync-check', 'activate-consistent', 'complete-conditions', 'import'].includes(match[1])) return { path, options, decode: x => x };
      const config = { ...options };
      if (config.json) config.json = toContract(config.json, domain);
      return { path: path.replace('/api/rules', '/api/domain/rules'), options: config, decode: toView };
    }, toContract, toView
  };
})();

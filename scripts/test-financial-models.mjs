import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadPageScript(file, marker, initialValues) {
  const html = fs.readFileSync(file, 'utf8');
  const script = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(match => match[1])
    .find(source => source.includes(marker));
  assert.ok(script, 'Expected calculator script in ' + file);

  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      elements.set(id, { value: '', textContent: '', innerHTML: '', style: {}, classList: { add() {}, remove() {} } });
    }
    return elements.get(id);
  }
  for (const [id, value] of Object.entries(initialValues)) element(id).value = String(value);

  function ChartStub(context, config) {
    this.data = JSON.parse(JSON.stringify(config.data));
    this.options = config.options || {};
    this.update = () => {};
  }
  ChartStub.defaults = { color: '', font: {} };

  const document = {
    getElementById(id) {
      if (id === 'compoundChart' || id === 'freedomChart') return { getContext: () => ({}) };
      return element(id);
    },
    addEventListener() {},
    querySelectorAll() { return []; }
  };
  const context = vm.createContext({
    document,
    Chart: ChartStub,
    console,
    localStorage: { getItem() { return null; }, setItem() {} },
    window: {}
  });
  vm.runInContext(script, context);
  return { context, element };
}

{
  const { context, element } = loadPageScript('dividends.html', 'function calcCompound()', {
    startAmt: 1000, monthAmt: 100, rate: 0, years: 1
  });
  context.initCompoundChart();
  context.calcCompound();
  const value = id => Number(element(id).textContent.replace(/[^\\d]/g, ''));
  assert.equal(value('totalInvested'), 2200, 'One-year contributions should total 12 monthly deposits plus starting capital');
  assert.equal(value('totalResult'), 2200, 'At 0% return the result must equal invested capital');

  element('rate').value = '12';
  context.calcCompound();
  let expected = 1000;
  for (let month = 0; month < 12; month++) expected = (expected + 100) * 1.01;
  const actual = Number(element('totalResult').textContent.replace(/[^\d]/g, ''));
  assert.equal(actual, Math.round(expected), 'Monthly compounding must match the stated beginning-of-month contribution convention');

  element('years').value = '61';
  context.calcCompound();
  assert.equal(element('totalResult').textContent, '—', 'Out-of-range horizon must be rejected');
}

{
  const { context, element } = loadPageScript('freedom.html', 'function calculateRoute()', {
    monthlyExp: 100000, currentCap: 0, monthlyAdd: 100000, yieldRate: 0, withdrawalRate: 4
  });
  context.initChart();
  context.calculateRoute();
  const value = id => Number(element(id).textContent.replace(/[^\\d]/g, ''));
  assert.equal(value('lvl1-val'), 600000, 'Six-month reserve should equal six months of expenses');
  assert.equal(value('lvl2-val'), 30000000, '4% withdrawal assumption should equal 25 annual expense multiples');

  element('withdrawalRate').value = '5';
  context.calculateRoute();
  assert.equal(value('lvl2-val'), 24000000, 'Changing withdrawal assumption must recalculate target capital');

  element('withdrawalRate').value = '0';
  context.calculateRoute();
  assert.equal(element('lvl2-val').textContent, '—', 'Invalid withdrawal assumption must not produce a misleading target');
}

console.log('OK: compound-growth and financial-independence calculations pass control cases.');

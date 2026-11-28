import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function runPage(file, marker, inputLists = {}) {
  const html = fs.readFileSync(file, 'utf8');
  const script = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(match => match[1])
    .find(source => source.includes(marker));
  assert.ok(script, 'Expected script in ' + file);

  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, { value: '', textContent: '', innerHTML: '', style: {} });
    return elements.get(id);
  }
  const document = {
    getElementById: element,
    querySelectorAll(selector) { return inputLists[selector] || []; },
    addEventListener() {}
  };
  function ChartStub() { this.data = { labels: [], datasets: [{ data: [] }] }; this.update = () => {}; }
  ChartStub.defaults = { color: '', font: {} };
  const context = vm.createContext({ document, Chart: ChartStub, console, localStorage: { getItem() { return null; }, setItem() {} }, window: { addEventListener() {}, location: { pathname: '/Dengi-v-poryadke/' + file } } });
  vm.runInContext(script, context);
  return { context, element };
}
const number = element => Number(element.textContent.replace(/[^\d]/g, ''));

{
  const { context } = runPage('tracker.html', 'function parseNumberValid(');
  assert.equal(context.parseNumberValid('1 234,56'), 1234.56, 'Tracker must parse Russian decimal and spaced thousands');
  assert.equal(context.parseNumberValid('-500'), 0, 'Tracker must not accept negative expenses');
  assert.equal(context.parseNumberValid('not-a-number'), 0, 'Tracker must treat invalid input as zero');
}

{
  const incomes = [{ value: '100000' }, { value: '-5000' }];
  const expenses = [
    { value: '30000', getAttribute: () => 'Food' },
    { value: '-2000', getAttribute: () => 'Invalid negative' },
    { value: '20000', getAttribute: () => 'Transport' }
  ];
  const { context, element } = runPage('balance.html', 'function calcBalance()', {
    '.inc-input': incomes, '.exp-input': expenses
  });
  context.calcBalance();
  assert.equal(number(element('total-inc')), 100000, 'Negative income entries must be ignored');
  assert.equal(number(element('total-exp')), 50000, 'Negative expense entries must be ignored');
  assert.equal(number(element('delta-val')), 50000, 'Balance delta must use non-negative inputs');
}

{
  const assets = [{ value: '1000000' }, { value: '-50000' }];
  const liabilities = [{ value: '300000' }, { value: '-5000' }];
  const { context, element } = runPage('networth.html', 'function calculateNW()', {
    '.asset-input': assets, '.liab-input': liabilities
  });
  context.calculateNW();
  assert.equal(number(element('assets-sum')), 1000000, 'Negative asset values must be ignored');
  assert.equal(number(element('liab-sum')), 300000, 'Negative liability entries must be ignored');
  assert.equal(number(element('net-worth-val')), 700000, 'Net worth must be assets minus liabilities');
}

console.log('OK: tracker, monthly balance, and net-worth input validation cases.');

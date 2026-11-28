import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync('accelerator.html', 'utf8');
const script = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1])
  .find(source => source.includes('function calcLoan()'));
assert.ok(script, 'Loan calculator script must exist');

const elements = new Map();
function element(id) {
  if (!elements.has(id)) {
    elements.set(id, { value: '', textContent: '', style: {}, innerHTML: '' });
  }
  return elements.get(id);
}
element('loanAmt').value = '1000000';
element('loanRate').value = '18';
element('loanMonths').value = '60';
element('extraPay').value = '0';

function ChartStub(context, config) {
  this.data = JSON.parse(JSON.stringify(config.data));
  this.update = () => {};
}
ChartStub.defaults = { color: '', font: {} };

const document = {
  getElementById(id) {
    if (id === 'loanChart') return { getContext: () => ({}) };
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
context.initChart();

context.calcLoan();
assert.equal(element('savedTime').textContent, '0 мес', 'No extra payment must not produce a negative or positive term saving');
assert.equal(element('savedMoney').textContent, '0 ₽', 'No extra payment must not produce interest savings');
assert.ok(Number(element('baseInterest').textContent.replace(/[^\d]/g, '')) > 0, 'Positive interest rate must produce interest');

element('extraPay').value = '5000';
context.calcLoan();
const baseInterest = Number(element('baseInterest').textContent.replace(/[^\d]/g, ''));
const acceleratedInterest = Number(element('newInterest').textContent.replace(/[^\d]/g, ''));
assert.ok(acceleratedInterest < baseInterest, 'Extra payments must reduce total interest');
assert.ok(Number.parseInt(element('savedTime').textContent, 10) > 0, 'Extra payments must shorten the modeled term');

element('loanRate').value = '0';
element('extraPay').value = '0';
context.calcLoan();
assert.equal(element('baseInterest').textContent, '0 ₽', 'Zero-rate loan must have zero modeled interest');
assert.equal(element('savedTime').textContent, '0 мес', 'Zero-rate/no-extra case must have no term saving');

element('loanMonths').value = '601';
context.calcLoan();
assert.equal(element('basePmt').textContent, '—', 'Out-of-range term must be rejected');

console.log('OK: loan schedule handles no-extra, extra-payment, zero-rate, and invalid-term cases.');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = (file) => fs.readFileSync(file, 'utf8');
const doc = (file) => new JSDOM(read(file)).window.document;

test('payment page states card acceptance and does not offer financing', () => {
  const text = doc('financing.html').querySelector('main').textContent;
  assert.match(text, /accept credit cards with no added card fee/);
  assert.match(text, /no financing provider is currently enabled/);
  assert.doesNotMatch(read('financing.html'), /acornfinance|wisetack|klarna|\bAPR\b|per month|pre-?qualif|pre-?approv/i);
});

test('service and price pages link card payments and budget help once, near the top', () => {
  for (const file of ['painting-alpharetta-ga.html', 'kitchen-remodeling-alpharetta-ga.html', 'bathroom-remodeling-alpharetta-ga.html', 'decks.html', 'flooring.html', 'gutters.html', 'kitchen-remodel-cost-alpharetta-ga.html', 'house-painting-cost-alpharetta-ga.html', 'index.html']) {
    const strips = doc(file).querySelectorAll('.pay-strip');
    assert.equal(strips.length, 1, file);
    assert.match(strips[0].textContent, /Credit cards accepted/, file);
    assert.equal(strips[0].querySelector('a').getAttribute('href'), '/financing', file);
  }
});

test('pages where a partner contractor holds the contract make no card promise', () => {
  for (const file of ['custom-homes.html', 'new-construction-cumming-ga.html', 'new-construction-johns-creek-ga.html', 'home-additions-alpharetta-ga.html']) {
    assert.equal(doc(file).querySelectorAll('.pay-strip').length, 0, file);
  }
});

test('the quote form shows one optional budget question outside the collapsed sections', () => {
  const page = doc('free-quote.html');
  const budget = page.querySelectorAll('[name="Estimated Budget"]');
  assert.equal(budget.length, 1);
  assert.equal(budget[0].closest('details'), null);
  assert.equal(budget[0].required, false);
  assert.ok(budget[0].closest('form'));
  assert.match(page.getElementById('budget-help').textContent, /Credit cards accepted/);
});

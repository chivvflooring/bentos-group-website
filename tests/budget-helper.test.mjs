import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('project-budget-helper.html', 'utf8');
function open(query = '') {
  const w = new JSDOM(html, { url: 'https://bentos-group.com/project-budget-helper' + query, runScripts: 'outside-only' }).window;
  w.eval(fs.readFileSync('js/budget-helper.js', 'utf8'));
  return w;
}
const fits = w => Object.fromEntries([...w.document.querySelectorAll('.budget-results li')].map(li => [li.querySelector('strong').textContent.split(':')[0], li.dataset.fit]));

test('page is indexable, labelled, licensed honestly and links only to real pages', () => {
  const d = new JSDOM(html).window.document;
  assert.equal(d.querySelectorAll('h1').length, 1);
  assert.ok(d.title.length <= 68);
  assert.match(d.querySelector('.price-note').textContent, /not Bento’s Group prices/);
  assert.match(d.body.textContent, /is not a licensed general contractor/);
  assert.ok(fs.readFileSync('sitemap.xml', 'utf8').includes('/project-budget-helper<'));
  for (const a of d.querySelectorAll('main a[href^="/"]:not([href^="/free-quote"])')) assert.ok(fs.existsSync(a.getAttribute('href').slice(1) + '.html'), a.href);
  for (const script of d.querySelectorAll('script[type="application/ld+json"]')) assert.doesNotMatch(script.textContent, /kitchen-remodel-cost/);
});
test('a $10,000 bathroom sorts every published option', () => {
  assert.deepEqual(fits(open('?need=bathroom&budget=10000')), { 'Regrout a full shower': 'fits', 'Walk-in shower': 'fits', 'Minor update': 'maybe', 'Partial remodel': 'over', 'Full renovation': 'over' });
});
test('size changes the result for priced-by-the-foot work, and bad input is explained', () => {
  const w = open('?need=hardwood&budget=5000'), size = w.document.getElementById('room-size');
  assert.equal(fits(w)['Sand and finish'], 'fits');
  size.value = '2000'; size.dispatchEvent(new w.Event('input'));
  assert.equal(fits(w)['Sand and finish'], 'maybe');
  size.value = ''; size.dispatchEvent(new w.Event('input'));
  assert.match(w.document.querySelector('.budget-results').textContent, /Enter a size/);
  assert.equal(w.sessionStorage.getItem('bentos_budget_plan'), null);
});
test('unknown links fall back safely and a tiny budget still gives a next step', () => {
  const w = open('?need=%3Cimg%3E&budget=-5');
  assert.equal(w.document.getElementById('need').value, 'countertops');
  assert.match(open('?need=kitchen&budget=500').document.querySelector('.budget-results').textContent, /start above \$500[\s\S]*in steps/);
});
test('the estimate form receives the visitor answers without overwriting their text', () => {
  const plan = open('?need=bathroom&budget=20000').sessionStorage.getItem('bentos_budget_plan');
  for (const typed of ['', 'My own words']) {
    const w = new JSDOM(fs.readFileSync('free-quote.html', 'utf8'), { url: 'https://bentos-group.com/free-quote?service=bathroom&source=project-budget-helper', runScripts: 'outside-only' }).window;
    w.sessionStorage.setItem('bentos_budget_plan', plan);
    w.document.getElementById('notes').value = typed;
    w.eval(fs.readFileSync('js/budget-prefill.js', 'utf8'));
    assert.equal(w.document.getElementById('notes').value, typed || 'My bathroom looks bad. I want to stay around $20,000.');
    assert.equal(w.document.getElementById('budget').value, '$20,000–$50,000');
  }
});

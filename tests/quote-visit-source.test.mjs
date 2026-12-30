import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const quote = readFileSync(new URL('../free-quote.html', import.meta.url), 'utf8');
const lead = readFileSync(new URL('../js/lead-events.js', import.meta.url), 'utf8');

function open(url, html = quote) {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only' });
  const { window } = dom;
  for (const script of window.document.querySelectorAll('script:not([src]):not([type])')) {
    try { window.eval(script.textContent); } catch (_) { /* unrelated page scripts */ }
  }
  window.eval(lead);
  window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
  return window;
}
const change = (window, id, value) => {
  const field = window.document.getElementById(id);
  field.value = value;
  field.dispatchEvent(new window.Event('change', { bubbles: true }));
};

test('only an explicit choice requests a showroom visit', () => {
  for (const url of ['https://bentos-group.com/free-quote', 'https://bentos-group.com/free-quote?service=flooring&appointment=showroom']) {
    const window = open(url);
    const doc = window.document;
    const answer = doc.getElementById('showroom-request');
    const help = doc.getElementById('showroom-choice-help');
    assert.equal(answer.value, '', 'a link must not choose for the customer');
    assert.equal(help.hidden, true);
    for (const [id, value] of [['showroom-date', '2027-01-15'], ['showroom-time', '10:30'], ['showroom-alternative', 'weekday afternoons']]) {
      change(window, id, value);
      assert.equal(answer.value, '', `${id} must not request a visit`);
      assert.equal(help.hidden, false);
    }
    doc.getElementById('reformaForm').dispatchEvent(new window.Event('submit', { cancelable: true }));
    assert.equal(doc.getElementById('success-visit').hidden, true, 'the confirmation must not mention a visit');
    change(window, 'showroom-request', 'Please arrange a DDCC showroom visit');
    assert.equal(help.hidden, true);
    change(window, 'showroom-request', 'No appointment requested');
    assert.equal(doc.getElementById('showroom-date').value, '2027-01-15', 'entries are never erased');
  }
});

test('priority pages keep their source even without a referrer', () => {
  for (const slug of ['bathroom-remodeling-roswell-ga', 'bathroom-remodeling-cumming-ga', 'bathroom-remodeling-johns-creek-ga', 'bathroom-remodeling-alpharetta-ga']) {
    const window = open(`https://bentos-group.com/free-quote?service=bathroom&source=${slug}`);
    assert.equal(window.document.querySelector('[name="Inquiry Source Page"]').value, `/${slug}`);
  }
});

test('Google Business Profile visits are identified', () => {
  const window = open('https://bentos-group.com/free-quote?source=gbp&utm_source=google&utm_medium=organic&utm_campaign=google_business_profile');
  assert.equal(window.document.querySelector('[name="Inquiry Source Page"]').value, 'Google Business Profile link');
  assert.equal(window.document.querySelector('[name="Campaign Tag"]').value, 'google-business-profile');
});

test('the mobile estimate button carries the page city only when the page names one', () => {
  const href = path => open(`https://bentos-group.com${path}`, '<body><main></main></body>').document.querySelector('.mobile-estimate').getAttribute('href');
  assert.match(href('/bathroom-remodeling-johns-creek-ga'), /city=johns-creek/);
  assert.match(href('/bathroom-remodeling-roswell-ga'), /city=roswell/);
  assert.doesNotMatch(href('/deck-painting-sandy-springs-dunwoody'), /city=/);
});

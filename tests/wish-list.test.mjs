import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { handler } from '../netlify/functions/quote.mjs';

const html = fs.readFileSync('wishlist.html', 'utf8');
const email = fs.readFileSync('docs/growth/emails/wishlist.html', 'utf8');
const text = fs.readFileSync('docs/growth/emails/wishlist.txt', 'utf8');
const pageScript = fs.readFileSync('js/wish-list.js', 'utf8').replace(/^import .*$/m, 'const createSubmissionGuard = () => ({ begin: () => true, finish() {} });');
const events = fs.readFileSync('js/lead-events.js', 'utf8');
const emailDoc = new JSDOM(email).window.document;
const wishLinks = [...emailDoc.querySelectorAll('a[href*="/wishlist"]')].map(link => link.href);

function open(url) {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only' });
  dom.window.eval(events);
  dom.window.document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
  dom.window.eval(pageScript);
  return dom.window;
}

test('every email project link opens the matching project and labels the request', () => {
  const expected = {
    painting: 'painting', flooring: 'Flooring', repairs: 'Handyman / Repair', decks: 'Decks & Porches',
    kitchen: 'Kitchen Remodeling', bathroom: 'Bathroom Remodeling', basement: 'Basement Remodeling', 'full-renovation': 'Full Renovation'
  };
  assert.equal(wishLinks.length, 9);
  for (const link of wishLinks) {
    const service = new URL(link).searchParams.get('service');
    const window = open(link);
    const data = new window.FormData(window.document.getElementById('reformaForm'));
    assert.equal(data.get('Service'), service ? expected[service] : '');
    assert.equal(data.get('Campaign Tag'), 'home-improvement-wishlist');
    assert.match(data.get('Link Source'), /utm_campaign=home_improvement_wishlist/);
    window.close();
  }
});

test('private values in a link never reach the request', () => {
  const window = open('https://bentos-group.com/wishlist?utm_source=person@example.com&service=constructor');
  const data = new window.FormData(window.document.getElementById('reformaForm'));
  assert.equal(data.get('Link Source'), null);
  assert.equal(data.get('Service'), '');
  window.close();
});

test('choosing phone or text swaps the required contact field', () => {
  const { document, Event } = open('https://bentos-group.com/wishlist');
  const contact = document.getElementById('wish-contact');
  contact.value = 'Text message';
  contact.dispatchEvent(new Event('change'));
  assert.equal(document.getElementById('client-phone').required, true);
  assert.equal(document.getElementById('client-email').disabled, true);
});

test('a wish list request reaches the business inbox with its campaign', async () => {
  let sent;
  const result = await handler({
    httpMethod: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      Name: 'Test Homeowner', Location: 'Roswell', Email: 'homeowner@example.com', Service: 'painting',
      'Inquiry Source Page': '/wishlist', 'Campaign Label': '2027 Home Improvement Wish List — Email'
    })
  }, null, { env: { RESEND_API_KEY: 'test' }, fetch: async (_url, options) => { sent = JSON.parse(options.body); return { ok: true }; } });
  assert.equal(result.statusCode, 201);
  assert.deepEqual(sent.to, ['charlesbgroup@gmail.com']);
  assert.equal(sent.reply_to, 'homeowner@example.com');
  assert.match(sent.text, /2027 Home Improvement Wish List — Email/);
});

test('the email keeps the brand rules and required footer', () => {
  for (const body of [email, text]) {
    assert.doesNotMatch(body, /Charles|Silva|Installation Made Easy|\bIME\b/i);
    assert.ok(body.includes('{{{RESEND_UNSUBSCRIBE_URL}}}'));
    assert.match(body, /910 Deerfield Crossing Drive/);
  }
  assert.ok(emailDoc.querySelector('img[src$="/assets/images/bentos-group-round-logo.png"]'));
  for (const image of emailDoc.images) {
    assert.ok(image.alt);
    assert.ok(fs.existsSync(`.${new URL(image.src).pathname}`));
  }
});

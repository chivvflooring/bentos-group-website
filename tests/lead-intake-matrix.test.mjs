// Customer intake checks. Every delivery is simulated: no email is sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { contactErrors } from '../js/contact-rules.js';
import { handler as quote } from '../netlify/functions/quote.mjs';
import { handler as punch } from '../netlify/functions/punch-list.mjs';

const quoteHtml = fs.readFileSync('free-quote.html', 'utf8');
const leadEvents = fs.readFileSync('js/lead-events.js', 'utf8');

async function send(handler, data, provider = async () => ({ ok: true, status: 200, json: async () => ({ id: 'qa' }) })) {
  const sent = [];
  const json = handler === punch;
  const result = await handler({
    httpMethod: 'POST',
    headers: { 'content-type': json ? 'application/json' : 'application/x-www-form-urlencoded' },
    body: json ? JSON.stringify(data) : new URLSearchParams(data).toString()
  }, {}, { env: { RESEND_API_KEY: 'test' }, fetch: async (url, options) => {
    sent.push({ key: options.headers['Idempotency-Key'], ...JSON.parse(options.body) });
    return provider(url, options);
  } });
  return { status: result.statusCode, body: JSON.parse(result.body), sent };
}
function openQuote(t, url) {
  const dom = new JSDOM(quoteHtml, { url, runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const w = dom.window;
  for (const script of w.document.querySelectorAll('script:not([src])')) w.eval(script.textContent);
  w.eval(leadEvents);
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  return w;
}
const person = { Name: 'Pat Example', Location: 'Roswell 30075', Service: 'Flooring' };
const repair = { name: 'Pat Example', zip: '30075', items: [{ id: 'deck', quantity: 1 }], photos: [] };

const contacts = [
  ['email only', 'Email', '', 'pat@example.com', true],
  ['phone only', 'Phone call', '6785550100', '', true],
  ['text message', 'Text message', '(678) 555-0100', '', true],
  ['both methods', 'No preference', '6785550100', 'pat@example.com', true],
  ['no preference, email only', 'No preference', '', 'pat@example.com', true],
  ['no contact', 'No preference', '', '', false],
  ['email preferred without email', 'Email', '6785550100', '', false],
  ['call preferred without phone', 'Phone call', '', 'pat@example.com', false],
  ['short phone', 'Text message', '555-0100', '', false],
  ['broken email', 'Email', '', 'pat@example', false]
];
for (const [label, preference, phone, email, accepted] of contacts) {
  test(`contact: ${label}`, async t => {
    assert.equal(contactErrors(preference, phone, email).length === 0, accepted);
    const w = openQuote(t, 'https://bentos-group.com/free-quote');
    assert.deepEqual(JSON.parse(JSON.stringify(w.bentosContactErrors(preference, phone, email))), contactErrors(preference, phone, email), 'page and server rules must match');
    const a = await send(quote, { ...person, Phone: phone, Email: email, 'Preferred Contact Method': preference });
    const b = await send(punch, { ...repair, phone, email, contactMethod: preference });
    for (const result of [a, b]) {
      assert.equal(result.status, accepted ? 201 : 400);
      assert.equal(result.sent.length, accepted ? 1 : 0);
      if (accepted) {
        assert.deepEqual(result.sent[0].to, ['charlesbgroup@gmail.com']);
        assert.equal(result.sent[0].reply_to, email || undefined);
        assert.match(result.sent[0].subject, /^\[LOCAL\]/);
      }
    }
  });
}

test('project city: visiting a city page never makes a request local', async t => {
  const w = openQuote(t, 'https://bentos-group.com/free-quote?service=kitchen&city=alpharetta&source=alpharetta-kitchen');
  const d = w.document;
  assert.equal(d.getElementById('location').value, '');
  assert.equal(d.querySelector('[name="Inquiry Source Page"]').value, '/kitchen-remodeling-alpharetta-ga');
  const result = await send(quote, { ...person, Phone: '6785550100', Location: 'Denver 80202', 'Inquiry Source Page': '/kitchen-remodeling-alpharetta-ga' });
  assert.match(result.sent[0].subject, /^\[OUT OF AREA\?\]/);
  assert.match(result.sent[0].text, /Location: Denver 80202/);
  assert.match(result.sent[0].text, /Inquiry Source Page: \/kitchen-remodeling-alpharetta-ga/);
});

test('out-of-area repair requests are labelled, not lost', async () => {
  const result = await send(punch, { ...repair, zip: '80202', phone: '6785550100' });
  assert.equal(result.status, 201);
  assert.match(result.sent[0].subject, /^\[OUT OF AREA\?\]/);
});

test('spam trap is never emailed and a link in the name is labelled', async () => {
  assert.equal((await send(quote, { ...person, Phone: '6785550100', _honey: 'x' })).sent.length, 0);
  assert.equal((await send(punch, { ...repair, phone: '6785550100', website: 'x' })).sent.length, 0);
  assert.match((await send(quote, { ...person, Name: 'Win https://spam.example', Phone: '6785550100' })).sent[0].subject, /^\[POSSIBLE SPAM\]/);
});

test('retrying the same request reuses one delivery key; a changed request does not', async () => {
  for (const [handler, base, change] of [
    [quote, { ...person, Phone: '6785550100' }, { 'Project Description': 'Stairs too' }],
    [punch, { ...repair, phone: '6785550100' }, { details: 'Stairs too' }]
  ]) {
    const first = await send(handler, base), again = await send(handler, base), changed = await send(handler, { ...base, ...change });
    assert.ok(first.sent[0].key);
    assert.equal(first.sent[0].key, again.sent[0].key);
    assert.notEqual(first.sent[0].key, changed.sent[0].key);
  }
});

test('failed, refused or unreferenced deliveries never report success', async () => {
  for (const provider of [
    async () => { throw new TypeError('offline'); },
    async () => ({ ok: false, status: 500, json: async () => ({}) }),
    async () => ({ ok: true, status: 200, json: async () => ({}) })
  ]) {
    assert.equal((await send(quote, { ...person, Phone: '6785550100' }, provider)).status, 502);
    assert.equal((await send(punch, { ...repair, phone: '6785550100' }, provider)).status, 502);
  }
});

test('a visit date without an explicit request is never booked', async () => {
  const result = await send(quote, { ...person, Phone: '6785550100', 'Preferred Showroom Date': '2027-01-15' });
  assert.match(result.sent[0].text, /Showroom Appointment Request: Please confirm with the customer/);
});

test('reports separate the services without customer details', t => {
  const cases = [
    [['painting'], 'painting'], [['Decks & Porches'], 'decks_porches'], [['Cabinet Painting'], 'cabinet_painting'],
    [['Cabinet Replacement'], 'cabinet_replacement'], [['Kitchen Remodeling'], 'kitchen'], [['Bathroom Remodeling'], 'bathroom'],
    [['Shower Repair'], 'shower_repair'], [['Flooring'], 'hardwood_refinishing', 'Hardwood refinishing'],
    [['Flooring'], 'hardwood_installation', '', 'Solid hardwood'], [['Flooring'], 'lvp_engineered', '', 'Luxury vinyl plank (LVP) / Laminate'],
    [['Flooring'], 'lvp_engineered', 'Replace existing flooring', 'Engineered hardwood'], [[], 'not_selected']
  ];
  for (const [services, expected, project = '', material = ''] of cases) {
    const w = openQuote(t, 'https://bentos-group.com/free-quote');
    const d = w.document;
    d.getElementById('client-name').value = 'Pat Example';
    d.getElementById('client-email').value = 'pat@example.com';
    d.getElementById('client-phone').value = '6785550100';
    d.getElementById('location').value = 'Roswell 30075';
    d.querySelectorAll('input[name="Service"]').forEach(input => { input.checked = services.includes(input.value); });
    d.getElementById('flooring-project-type').value = project;
    d.getElementById('flooring-type').value = material;
    w.bentosTrackQuote(d.querySelector('form'));
    assert.equal(w.dataLayer.at(-1).event, 'generate_lead');
    assert.equal(w.dataLayer.at(-1).lead_service, expected);
    assert.doesNotMatch(JSON.stringify(w.dataLayer), /Pat|pat@|6785550100|Roswell/);
    w.bentosTrack('punch_list_submitted', { lead_service: 'punch_list' });
    assert.equal(w.dataLayer.at(-1).event, 'punch_list_submitted');
    w.bentosTrack('generate_lead', { lead_service: 'pat@example.com' });
    assert.equal(w.dataLayer.at(-1).lead_service, undefined);
  }
});

test('old service links select a real service', t => {
  for (const [key, value] of [['deck', 'Decks & Porches'], ['remodeling', 'Full Renovation'], ['cabinet-painting', 'Cabinet Painting'], ['shower-repair', 'Shower Repair']]) {
    const w = openQuote(t, `https://bentos-group.com/free-quote?service=${key}`);
    assert.equal(w.document.querySelector('input[name="Service"]:checked').value, value);
  }
});

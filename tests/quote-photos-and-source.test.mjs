import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { handler } from '../netlify/functions/quote.mjs';
import { submissionRequest } from '../js/form-submit.js';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70]).toString('base64');

function jsonEvent(body) {
  return { httpMethod: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

function deps(capture) {
  return {
    env: { RESEND_API_KEY: 'test-key' },
    fetch: async (_url, options) => { capture.payload = JSON.parse(options.body); return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ id: 'test-ref' }) }; }
  };
}

function loadForm(query, referrer) {
  const dom = new JSDOM(fs.readFileSync('free-quote.html', 'utf8'), {
    url: 'https://bentos-group.com/free-quote' + query, referrer, runScripts: 'outside-only'
  });
  for (const script of dom.window.document.querySelectorAll('script:not([src])')) dom.window.eval(script.textContent);
  return dom;
}

test('main services are visible as buttons at the top of the quote form', () => {
  const dom = loadForm('');
  const d = dom.window.document;
  const buttons = Array.from(d.querySelectorAll('.service-picker .service-buttons input[name="Service"]'), input => input.value);
  assert.deepEqual(buttons, ['painting', 'Decks & Porches', 'Exterior Repairs', 'Gutters', 'Kitchen Remodeling', 'Bathroom Remodeling', 'Basement Remodeling', 'Flooring']);
  assert.equal(d.querySelector('.service-buttons').closest('details'), null, 'main service buttons must not be hidden');
  const picker = d.querySelector('.service-picker');
  const contact = d.querySelector('#client-name').closest('fieldset');
  assert.ok(picker.compareDocumentPosition(contact) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING, 'services come before contact details');
  const values = Array.from(d.querySelectorAll('input[name="Service"]'), input => input.value);
  assert.equal(new Set(values).size, values.length, 'each service appears once');
  assert.ok(d.querySelector('#project-photos[type="file"][multiple]'));
  assert.equal(d.querySelector('#project-photos').name, '', 'file input is not sent as a raw form field');
  dom.window.close();
});

test('gutters and exterior repair links preselect their service', () => {
  for (const [key, value] of [['gutters', 'Gutters'], ['exterior-repairs', 'Exterior Repairs']]) {
    const dom = loadForm(`?service=${key}&source=${key}`);
    const d = dom.window.document;
    assert.deepEqual(Array.from(d.querySelectorAll('input[name="Service"]:checked'), input => input.value), [value]);
    assert.equal(d.querySelector('input[name="Inquiry Source Page"]').value, `/${key}`);
    dom.window.close();
  }
});

test('outside link labels such as ?source=houzz reach the quote request', () => {
  const dom = loadForm('?source=houzz&utm_medium=organic_social&utm_campaign=private%20name&utm_source=a@b.com', 'https://www.google.com/search?q=private');
  const d = dom.window.document;
  assert.equal(d.querySelector('input[name="Link Source"]').value, 'source=houzz, utm_medium=organic_social');
  assert.equal(d.querySelector('input[name="Referring Website"]').value, 'www.google.com');
  dom.window.close();
});

test('the function emails source fields and attaches photos', async () => {
  const capture = {};
  const result = await handler(jsonEvent({
    Name: 'QA Website Test', Location: 'Alpharetta', Phone: '678-571-7028', Service: 'Gutters\nPainting',
    'Inquiry Source Page': '/gutters', 'Link Source': 'source=houzz', 'Referring Website': 'www.google.com',
    'Campaign Tag': 'nextdoor-profile-organic', photos: [{ content: JPEG }, { content: JPEG }]
  }), {}, deps(capture));
  assert.equal(result.statusCode, 201);
  assert.match(capture.payload.text, /Link Source: source=houzz/);
  assert.match(capture.payload.text, /Inquiry Source Page: \/gutters/);
  assert.match(capture.payload.text, /Referring Website: www\.google\.com/);
  assert.match(capture.payload.text, /Campaign Tag: nextdoor-profile-organic/);
  assert.match(capture.payload.text, /Photos: 2 attached/);
  assert.deepEqual(capture.payload.attachments.map(a => a.filename), ['project-photo-1.jpg', 'project-photo-2.jpg']);
});

test('the function rejects non-image or too many photos', async () => {
  const base = { Name: 'QA Website Test', Location: 'Alpharetta', Phone: '678-571-7028' };
  for (const photos of [[{ content: Buffer.from('<script>').toString('base64') }], Array(6).fill({ content: JPEG }), 'text']) {
    const capture = {};
    const result = await handler(jsonEvent({ ...base, photos }), {}, deps(capture));
    assert.equal(result.statusCode, 400);
    assert.equal(capture.payload, undefined);
  }
});

test('requests with photos are sent as JSON, others stay form-encoded', () => {
  const data = new URLSearchParams({ Name: 'A', Service: 'Gutters' });
  const plain = submissionRequest('https://bentos-group.com/.netlify/functions/quote', data);
  assert.match(plain.headers['Content-Type'], /x-www-form-urlencoded/);
  const withPhotos = submissionRequest('https://bentos-group.com/.netlify/functions/quote', data, [{ content: JPEG }]);
  assert.equal(withPhotos.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(withPhotos.body), { Name: 'A', Service: 'Gutters', photos: [{ content: JPEG }] });
});

test('the home page shows no multi-megabyte project images', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  for (const [, file] of html.matchAll(/(?:src|poster)="[./]*(assets\/images\/projects\/[^"]+)"/g)) {
    assert.ok(fs.statSync(file).size < 700_000, file);
  }
});

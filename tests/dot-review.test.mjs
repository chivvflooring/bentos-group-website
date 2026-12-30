// Checks for the independent review of the request forms. Every delivery is simulated.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import * as rules from '../js/contact-rules.js';
import * as sender from '../js/form-submit.js';
import * as pricing from '../js/punch-pricing.js';
import { handler as quote } from '../netlify/functions/quote.mjs';
import { handler as punch } from '../netlify/functions/punch-list.mjs';

const read = path => fs.readFileSync(path, 'utf8');
const tick = (ms = 25) => new Promise(resolve => setTimeout(resolve, ms));
const noImports = path => read(path).replace(/^import .*$/gm, '').replace(/^export /gm, '');

// Opens one of the three Bento's forms connected to the real server code, with a pretend email provider.
async function open(t, page, { query = '', accept = true, consent = 'accept', local = {} } = {}) {
  const dom = new JSDOM(read(`${page}.html`), { url: `https://bentos-group.com/${page}${query}`, runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const w = dom.window, d = w.document, sent = [];
  await new Promise(resolve => w.addEventListener('load', resolve));
  w.localStorage.setItem('bentos_cookie_choice', consent);
  for (const key in local) w.localStorage.setItem(key, local[key]);
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.scrollTo = () => {};
  w.console.error = () => {};
  const state = { accept };
  const deliver = async (url, options) => {
    if (!/functions/.test(String(url))) return { ok: true, json: async () => ({ series_list: [] }) };
    const isPunch = /punch-list/.test(url);
    const result = await (isPunch ? punch : quote)({ httpMethod: 'POST', headers: { 'content-type': isPunch ? 'application/json' : 'application/x-www-form-urlencoded' }, body: String(options.body) }, {}, {
      env: { RESEND_API_KEY: 'test' },
      fetch: async (_, o) => { sent.push(JSON.parse(o.body)); return { ok: state.accept, status: state.accept ? 200 : 500, json: async () => ({ id: 'qa' }) }; }
    });
    return { ok: result.statusCode < 300, status: result.statusCode, json: async () => JSON.parse(result.body) };
  };
  w.fetch = deliver;
  globalThis.document = d;
  Object.assign(w, rules, pricing, { createSubmissionGuard: sender.createSubmissionGuard, sendFormSubmit: (a, b) => sender.sendFormSubmit(a, b, deliver) });
  if (page === 'free-quote') for (const script of d.querySelectorAll('script:not([src]):not([type="application/ld+json"])')) w.eval(script.textContent);
  w.eval(read('js/lead-events.js'));
  if (page === 'punch-list') {
    w.opened = [];
    w.URL.createObjectURL = file => file.name || 'ready';
    w.URL.revokeObjectURL = () => {};
    w.Image = class { naturalWidth = 10; naturalHeight = 10; decode() { return /^bad/.test(this.src) ? Promise.reject(new Error('x')) : /^slow/.test(this.src) ? new Promise(resolve => w.opened.push(resolve)) : Promise.resolve(); } };
    w.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, drawImage() {} });
    w.HTMLCanvasElement.prototype.toBlob = done => done(new w.Blob([new Uint8Array([255, 216, 255, 1])], { type: 'image/jpeg' }));
    w.eval(`(() => {${noImports('js/repair-photos.js')}\n${noImports('js/punch-list.js')}})()`);
    d.querySelector('#services input[type=checkbox]').click();
  } else {
    w.eval(`(() => {${noImports(page === 'cabinetry' ? 'js/cabinetry.js' : 'js/free-quote-form.js')}})()`);
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await tick();
  }
  const ids = {
    'free-quote': { name: '#client-name', phone: '#client-phone', email: '#client-email', city: '#location', method: '#contact-preference', text: '#notes', form: '#reformaForm' },
    cabinetry: { name: '#fullName', phone: '#phone', email: '#email', city: '#zipCode', method: '#contactPreference', form: '#lead-form' },
    'punch-list': { name: '[name=name]', phone: '[name=phone]', email: '[name=email]', city: '[name=zip]', method: '[name=contactMethod]', text: '#details', form: '#repair-form' }
  }[page];
  const fill = values => { for (const key in values) { const input = d.querySelector(ids[key]); input.value = values[key]; input.dispatchEvent(new w.Event('change', { bubbles: true })); } };
  const events = () => Array.from(w.dataLayer || []).map(item => item.event + (item.lead_status ? `:${item.lead_status}` : '')).filter(name => /accepted|generate_lead|submitted|test_success/.test(name));
  fill({ name: 'Pat Example', city: '30075' });
  return { w, d, sent, state, fill, events, value: key => d.querySelector(ids[key]).value,
    submit: async () => { d.querySelector(ids.form).dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await tick(); } };
}
const pages = ['free-quote', 'cabinetry', 'punch-list'];

for (const page of pages) {
  test(`${page}: every contact choice works on its own`, async t => {
    for (const [method, phone, email, accepted] of [
      ['Email', '', 'pat@example.com', true], ['Phone call', '6785550100', '', true], ['Text message', '6785550100', '', true],
      ['No preference', '6785550100', '', true], ['No preference', '', 'pat@example.com', true],
      ['No preference', '', '', false], ['Email', '6785550100', '', false], ['Text message', '', 'pat@example.com', false]
    ]) {
      const p = await open(t, page);
      p.fill({ method, phone, email });
      await p.submit();
      assert.equal(p.sent.length, accepted ? 1 : 0, `${method} / ${phone} / ${email}`);
    }
  });

  test(`${page}: a mistake in the optional contact can be removed with one tap`, async t => {
    for (const [method, phone, email, wrong] of [
      ['Email', '12', 'pat@example.com', 'phone'], ['Phone call', '6785550100', 'pat@', 'email'],
      ['Text message', '6785550100', 'pat@', 'email'], ['No preference', '6785550100', 'pat@', 'email'], ['No preference', '12', 'pat@example.com', 'phone']
    ]) {
      const p = await open(t, page);
      p.fill({ method, phone, email });
      await p.submit();
      assert.equal(p.sent.length, 0);
      const remove = p.d.querySelector('.remove-contact');
      assert.match(remove.textContent, wrong === 'phone' ? /phone/ : /email/);
      remove.click();
      assert.equal(p.value(wrong), '');
      assert.equal(p.value('name'), 'Pat Example');
      await p.submit();
      assert.equal(p.sent.length, 1);
    }
    const required = await open(t, page);
    required.fill({ method: 'Phone call', phone: '12', email: 'pat@example.com' });
    await required.submit();
    assert.equal(required.d.querySelector('.remove-contact'), null, 'the chosen method cannot be removed');
  });

  test(`${page}: accepted requests are counted apart from new customers`, async t => {
    const conversion = page === 'punch-list' ? 'punch_list_submitted' : 'generate_lead';
    const contact = { method: 'Text message', phone: '6785550100' };
    const day = 86400000;
    const cases = [
      ['new', {}, {}, ['estimate_form_accepted:new', conversion]],
      ['spam link', { name: 'Win https://spam.example' }, {}, ['estimate_form_accepted:review']],
      ['staff test', { name: 'SYSTEM TEST - NOT A CUSTOMER' }, {}, [page === 'punch-list' ? 'punch_list_test_success' : 'quote_test_success']],
      ['repeat', {}, { local: { bentos_lead_counted: String(Date.now() - day) } }, ['estimate_form_accepted:repeat']],
      ['old customer count expired', {}, { local: { bentos_lead_counted: String(Date.now() - 31 * day) } }, ['estimate_form_accepted:new', conversion]]
    ];
    if (page !== 'cabinetry') cases.push(
      ['sales pitch', { text: 'We offer SEO and digital marketing' }, {}, ['estimate_form_accepted:review']],
      ['inspiration link', { text: 'Like this https://www.houzz.com/photos/1' }, {}, ['estimate_form_accepted:new', conversion]]);
    for (const [label, values, options, expected] of cases) {
      const p = await open(t, page, options);
      p.fill({ ...contact, ...values });
      await p.submit();
      assert.equal(p.sent.length, 1, `${label} is always delivered`);
      assert.deepEqual(p.events(), expected, label);
      assert.doesNotMatch(JSON.stringify(p.w.dataLayer), /Pat Example|6785550100|30075|houzz|SEO/);
    }
    const declined = await open(t, page, { consent: 'reject' });
    declined.fill(contact);
    await declined.submit();
    assert.equal(declined.w.localStorage.getItem('bentos_lead_counted'), null, 'nothing is stored without consent');
    const failed = await open(t, page, { accept: false });
    failed.fill(contact);
    await failed.submit();
    assert.deepEqual(failed.events(), []);
  });
}

test('past customers are not counted as new', async t => {
  const p = await open(t, 'free-quote');
  p.fill({ phone: '6785550100' });
  p.d.getElementById('discovery-source').value = 'I am a past customer';
  await p.submit();
  assert.deepEqual(p.events(), ['estimate_form_accepted:returning']);
});

test('the owner sees suspicious requests labelled, and an unusable optional email is never a reply address', async () => {
  const send = async data => {
    let message;
    await quote({ httpMethod: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ Name: 'Pat', Location: 'Roswell', Phone: '6785550100', ...data }) }, {}, {
      env: { RESEND_API_KEY: 'x' }, fetch: async (_, o) => { message = JSON.parse(o.body); return { ok: true, status: 200, json: async () => ({ id: 'qa' }) }; } });
    return message;
  };
  assert.match((await send({ 'Project Description': 'Need more leads for your business?' })).subject, /^\[POSSIBLE SALES PITCH\]/);
  const message = await send({ Email: 'pat@' });
  assert.equal(message.reply_to, undefined);
  assert.match(message.text, /Email: pat@/);
});

const photo = (name, size = 100, type = 'image/jpeg') => ({ name, size, type });
function choose(p, files) {
  const input = p.d.getElementById('repair-photos');
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  input.dispatchEvent(new p.w.Event('change'));
}
test('photos: good ones are sent and every problem is explained to both sides', async t => {
  const p = await open(t, 'punch-list');
  p.fill({ phone: '6785550100' });
  choose(p, [photo('a.jpg'), photo('bad.jpg'), photo('b.png'), photo('huge.jpg', 30_000_000), photo('c.jpg'), photo('sixth.jpg')]);
  await tick();
  assert.match(p.d.getElementById('photo-status').textContent, /3 photos are ready\. Not attached: Photo 2 \(bad\.jpg\).*Photo 4 \(huge\.jpg\).*Photo 6 \(sixth\.jpg\)/);
  await p.submit(); await tick();
  assert.equal(p.sent[0].attachments.length, 3);
  assert.match(p.sent[0].text, /could not attach: Photo 2 \(bad\.jpg\)/);
});
test('photos: a failed or changed selection never loses the request or sends the wrong photos', async t => {
  const none = await open(t, 'punch-list');
  none.fill({ phone: '6785550100' });
  choose(none, [photo('bad.jpg')]);
  await tick(); await none.submit();
  assert.equal(none.sent.length, 1);

  const p = await open(t, 'punch-list');
  p.fill({ phone: '6785550100' });
  choose(p, [photo('slow1.jpg')]);
  await p.submit();
  choose(p, [photo('slow2.jpg'), photo('new.jpg')]);
  p.w.opened[0](); await tick();
  assert.equal(p.sent.length, 0, 'waits for the new selection');
  p.w.opened[1](); await tick(60);
  assert.equal(p.sent[0].attachments.length, 2);
});
test('photos: if sending with photos fails, the customer can send without them', async t => {
  const p = await open(t, 'punch-list', { accept: false });
  p.fill({ phone: '6785550100' });
  choose(p, [photo('a.jpg')]);
  await tick(); await p.submit(); await tick();
  p.state.accept = true;
  Object.defineProperty(p.d.getElementById('repair-photos'), 'files', { value: [], configurable: true });
  p.d.getElementById('send-without-photos').click();
  await tick(60);
  assert.equal(p.sent.at(-1).attachments.length, 0);
  assert.match(p.sent.at(-1).text, /1 left out because/);
});

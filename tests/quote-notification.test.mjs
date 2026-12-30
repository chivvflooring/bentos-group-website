import test from 'node:test';
import assert from 'node:assert/strict';
import { handler, leadLabel } from '../netlify/functions/quote.mjs';
import { readFileSync } from 'node:fs';

function event(params, contentType = 'application/x-www-form-urlencoded') {
  return {
    httpMethod: 'POST',
    headers: { 'content-type': contentType },
    body: contentType === 'application/json' ? JSON.stringify(params) : new URLSearchParams(params).toString()
  };
}

test('public quote page uses the verified same-origin delivery path and accurate status copy', () => {
  const html = readFileSync(new URL('../free-quote.html', import.meta.url), 'utf8');
  assert.match(html, /action="\/\.netlify\/functions\/quote"/);
  assert.match(html, /Your request is sent securely to our team\./);
  assert.match(html, /Request Delivered/);
  assert.doesNotMatch(html, /form is processed by FormSubmit/);
});

test('valid quote emails only the owner and keeps the verified customer reply address', async () => {
  let outbound;
  const result = await handler(event({
    Name: 'QA Website Test', Location: 'Alpharetta 30005', Phone: '678-555-0100',
    Email: 'qa@example.com', Service: 'Flooring\nPainting',
    'Customer Reported Discovery': 'AI assistant (ChatGPT, Gemini, Perplexity or another)'
  }), {}, {
    env: { RESEND_API_KEY: 'test-key' },
    fetch: async (_url, options) => {
      outbound = JSON.parse(options.body);
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ id: 'qa' }) };
    }
  });
  assert.equal(result.statusCode, 201);
  assert.deepEqual(outbound.to, ['charlesbgroup@gmail.com']);
  assert.equal(outbound.reply_to, 'qa@example.com');
  assert.match(outbound.subject, /Flooring/);
  assert.match(outbound.text, /Painting/);
  assert.doesNotMatch(outbound.text, /test-key/);
});

test('phone-only quote is accepted without inventing a reply email', async () => {
  let outbound;
  const result = await handler(event({ Name: 'Phone Lead', Location: 'Roswell', Phone: '(678) 555-0199', Service: 'Deck' }), {}, {
    env: { RESEND_API_KEY: 'test-key' },
    fetch: async (_url, options) => {
      outbound = JSON.parse(options.body);
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ id: 'qa' }) };
    }
  });
  assert.equal(result.statusCode, 201);
  assert.equal('reply_to' in outbound, false);
});

test('invalid contact data is rejected before email delivery', async () => {
  let calls = 0;
  const result = await handler(event({ Name: 'A', Location: '', Phone: '12', Email: 'bad' }), {}, {
    env: { RESEND_API_KEY: 'test-key' }, fetch: async () => { calls += 1; }
  });
  assert.equal(result.statusCode, 400);
  assert.equal(calls, 0);
});

test('honeypot submission is quietly accepted without sending', async () => {
  let calls = 0;
  const result = await handler(event({ Name: 'Bot', Location: 'Atlanta', Phone: '6785550100', _honey: 'filled' }), {}, {
    env: { RESEND_API_KEY: 'test-key' }, fetch: async () => { calls += 1; }
  });
  assert.equal(result.statusCode, 202);
  assert.equal(calls, 0);
});

test('provider failure cannot be presented as a successful quote', async () => {
  const result = await handler(event({ Name: 'QA Test', Location: 'Johns Creek', Phone: '6785550100' }), {}, {
    env: { RESEND_API_KEY: 'test-key' },
    fetch: async () => ({ ok: false, status: 500, headers: { get: () => 'request-id' } })
  });
  assert.equal(result.statusCode, 502);
  assert.equal(JSON.parse(result.body).ok, undefined);
});

async function deliver(params) {
  let outbound;
  const result = await handler(event(params), {}, {
    env: { RESEND_API_KEY: 'test-key' },
    fetch: async (_url, options) => { outbound = JSON.parse(options.body); return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ id: 'qa' }) }; }
  });
  return { result, outbound };
}

test('a link in the name or city is labelled, not silently dropped', async () => {
  const { result, outbound } = await deliver({ Name: 'Ann https://example.com', Location: 'https://example.com', Phone: '6785550100' });
  assert.equal(result.statusCode, 201);
  assert.match(outbound.subject, /^\[POSSIBLE SPAM\]/);
  assert.doesNotMatch(outbound.subject, /https?:/);
  assert.match(outbound.text, /6785550100/);
});

test('source page and campaign reach the owner email', async () => {
  const { outbound } = await deliver({ Name: 'Pat', Location: 'Roswell', Phone: '6785550100',
    'Inquiry Source Page': '/bathroom-remodeling-roswell-ga', 'Campaign Label': 'Google Business Profile — Website link' });
  assert.match(outbound.text, /Inquiry Source Page: \/bathroom-remodeling-roswell-ga/);
  assert.match(outbound.text, /Campaign Label: Google Business Profile/);
});

test('a visit date never appears beside "No appointment requested"', async () => {
  const base = { Name: 'Pat', Location: 'Roswell', Phone: '6785550100', 'Showroom Appointment Request': 'No appointment requested' };
  const dated = await deliver({ ...base, 'Preferred Showroom Date': '2027-01-15' });
  assert.doesNotMatch(dated.outbound.text, /No appointment requested/);
  assert.match(dated.outbound.text, /Not requested\. The customer entered visit details/);
  assert.match(dated.outbound.text, /2027-01-15/);
  assert.match((await deliver(base)).outbound.text, /No appointment requested/);
});

test('owner delivery checks are marked as tests', async () => {
  const { outbound } = await deliver({ Name: 'SYSTEM TEST — NOT A CUSTOMER — BENTO QA', Location: 'Roswell', Email: 'charlesbgroup@gmail.com' });
  assert.match(outbound.subject, /^\[TEST\] \[LOCAL\]/);
});

test('requests are labelled by area without being discarded', () => {
  for (const place of ['Alpharetta 30005', '30324', 'roswell', 'Cumming, GA']) assert.equal(leadLabel(place), 'LOCAL');
  assert.equal(leadLabel('10001'), 'OUT OF AREA?');
  assert.equal(leadLabel('San Jose'), 'CHECK CITY');
});

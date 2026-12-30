import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const text = (file) => new JSDOM(fs.readFileSync(file, 'utf8')).window.document;
const clean = (s) => s.replace(/\s+/g, ' ').replace(/’/g, "'").trim();
const cities = ['cumming', 'johns-creek'];
const pages = ['custom-homes', 'roofing', ...cities.flatMap((c) => [`new-construction-${c}-ga`, `home-additions-${c}-ga`, `full-home-renovation-${c}-ga`])];

for (const page of pages) {
  test(`${page} says who holds the license`, () => {
    const d = text(`${page}.html`);
    assert.ok(clean(d.querySelector('main').textContent).includes("Bento's Group is not a licensed general contractor."));
  });
}

test('no public page says Bento\'s Group is licensed, insured or bonded', () => {
  for (const file of fs.readdirSync('.').filter((f) => f.endsWith('.html'))) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /licensed (and|&amp;|&) (insured|bonded)|fully licensed|we are licensed/i, file);
  }
});

test('new construction FAQ answers match their structured data', () => {
  for (const c of cities) {
    const d = text(`new-construction-${c}-ga.html`);
    const visible = clean(d.querySelector('#faq').textContent);
    const answer = 'Yes, together with a licensed builder.';
    assert.ok(visible.includes(answer), c);
    const ld = [...d.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.stringify(JSON.parse(s.textContent))).join('');
    assert.ok(ld.includes(answer), c);
  }
});

test('partners are described as independent companies, not staff', () => {
  for (const page of ['about-us', 'custom-homes', 'new-construction-cumming-ga', 'new-construction-johns-creek-ga']) {
    const main = clean(text(`${page}.html`).querySelector('main').textContent);
    assert.match(main, /architects, designers, engineers and licensed general contractors/, page);
    assert.match(main, /independent companies/, page);
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

for (const [slug, value] of [['gutters', 'Handyman / Repair'], ['exterior-repairs', 'Handyman / Repair'], ['painting-alpharetta-ga', 'painting']]) {
  test(`${slug} is indexable, linked and leads to a prefilled quote with its source`, () => {
    const page = new JSDOM(fs.readFileSync(`${slug}.html`, 'utf8'), { url: `https://bentos-group.com/${slug}` });
    const d = page.window.document;
    assert.equal(d.querySelectorAll('h1').length, 1);
    assert.match(d.querySelector('h1').textContent, /Alpharetta, GA/);
    JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent);
    assert.equal(d.querySelector('link[rel="canonical"]').href, `https://bentos-group.com/${slug}`);
    assert.ok(fs.readFileSync('sitemap.xml', 'utf8').includes(`https://bentos-group.com/${slug}<`));
    for (const from of ['index.html', 'services.html', 'service-areas.html']) {
      assert.ok(fs.readFileSync(from, 'utf8').includes(`href="/${slug}"`), `${from} links to ${slug}`);
    }
    // The About page says Bento's Group is not a licensed general contractor.
    assert.doesNotMatch(d.documentElement.outerHTML, /licensed and insured|Cumming|Forsyth/i);
    const form = new JSDOM(fs.readFileSync('free-quote.html', 'utf8'), { url: d.querySelector('.hub-actions a').href, runScripts: 'outside-only' });
    for (const script of form.window.document.querySelectorAll('script:not([src])')) form.window.eval(script.textContent);
    assert.equal(form.window.document.querySelector('input[name="Service"]:checked').value, value);
    assert.equal(form.window.document.querySelector('input[name="Inquiry Source Page"]').value, `/${slug}`);
    form.window.close(); page.window.close();
  });
}

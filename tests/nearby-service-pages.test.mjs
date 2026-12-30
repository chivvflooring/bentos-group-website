import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

for (const [slug, city, value] of [
  ['painting-roswell-ga', 'Roswell, GA', 'painting'],
  ['painting-exterior-repairs-milton-ga', 'Milton, GA', 'painting'],
  ['deck-repair-johns-creek-ga', 'Johns Creek, GA', 'Decks & Porches'],
]) {
  test(`${slug} is indexable, linked and leads to a prefilled quote with its city and source`, () => {
    const page = new JSDOM(fs.readFileSync(`${slug}.html`, 'utf8'), { url: `https://bentos-group.com/${slug}` });
    const d = page.window.document;
    assert.equal(d.querySelectorAll('h1').length, 1);
    assert.ok(d.querySelector('h1').textContent.includes(city));
    const ld = JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent);
    assert.equal(ld.url, `https://bentos-group.com/${slug}`);
    assert.equal(d.querySelector('link[rel="canonical"]').href, `https://bentos-group.com/${slug}`);
    assert.ok(fs.readFileSync('sitemap.xml', 'utf8').includes(`https://bentos-group.com/${slug}<`));
    assert.ok(fs.readFileSync('_redirects', 'utf8').includes(`/${slug}.html /${slug} 301!`));
    for (const from of ['index.html', 'services.html', 'service-areas.html']) {
      assert.ok(fs.readFileSync(from, 'utf8').includes(`href="/${slug}"`), `${from} links to ${slug}`);
    }
    for (const a of d.querySelectorAll('a[href^="/free-quote"]')) assert.equal(a.href, d.querySelector('.hub-actions a').href);
    const form = new JSDOM(fs.readFileSync('free-quote.html', 'utf8'), { url: d.querySelector('.hub-actions a').href, runScripts: 'outside-only' });
    for (const script of form.window.document.querySelectorAll('script:not([src])')) form.window.eval(script.textContent);
    assert.equal(form.window.document.querySelector('input[name="Service"]:checked').value, value);
    assert.equal(form.window.document.querySelector('input[name="Inquiry Source Page"]').value, `/${slug}`);
    assert.ok(form.window.document.body.textContent.includes(city));
    form.window.close(); page.window.close();
  });
}

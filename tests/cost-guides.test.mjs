import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const guides = [
  ['kitchen-remodel-cost-alpharetta-ga', 'Kitchen Remodeling'], ['cabinet-countertop-cost', 'Kitchen Remodeling'],
  ['bathroom-remodel-cost-alpharetta-ga', 'Bathroom Remodeling'], ['basement-finishing-cost-alpharetta-ga', 'Basement Remodeling'],
  ['hardwood-floor-refinishing-cost', 'Flooring'], ['house-painting-cost-alpharetta-ga', 'painting'], ['deck-cost-alpharetta-ga', 'Decks & Porches'],
];
const services = [
  ['trim-carpentry-alpharetta-ga', 'Handyman / Repair'], ['tile-repair-restoration-alpharetta-ga', 'Handyman / Repair'],
  ['home-additions-alpharetta-ga', 'Home Addition'], ['countertops-alpharetta-ga', 'Kitchen Remodeling'],
  ['framing-alpharetta-ga', 'Handyman / Repair'], ['flooring-contractor-alpharetta-ga', 'Flooring'],
  ['marble-bathroom-installation-alpharetta-ga', 'Bathroom Remodeling'], ['organic-floor-refinishing-alpharetta-ga', 'Flooring'],
];
for (const [slug, value] of [...guides, ...services]) {
  test(`${slug} is indexable, linked, sourced and leads to a prefilled quote`, () => {
    const page = new JSDOM(fs.readFileSync(`${slug}.html`, 'utf8'), { url: `https://bentos-group.com/${slug}` });
    const d = page.window.document;
    assert.equal(d.querySelectorAll('h1').length, 1);
    assert.equal(d.querySelector('link[rel="canonical"]').href, `https://bentos-group.com/${slug}`);
    assert.equal(JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent).url, `https://bentos-group.com/${slug}`);
    assert.ok(d.title.length <= 68, d.title);
    assert.ok(fs.readFileSync('sitemap.xml', 'utf8').includes(`https://bentos-group.com/${slug}<`));
    for (const from of ['index.html', 'services.html', 'service-areas.html']) assert.ok(fs.readFileSync(from, 'utf8').includes(`href="/${slug}"`), from);
    // Prices are third-party ranges, labelled as such and linked to their source.
    const note = d.querySelector('.price-note');
    if (slug === 'organic-floor-refinishing-alpharetta-ga') assert.equal(note, null); // points to the price guide instead
    else assert.match(note.textContent, /not Bento’s Group prices/);
    if (note) assert.match(note.querySelector('a').href, /^https:\/\/(homeguide|www\.angi)\.com\//);
    for (const a of d.querySelectorAll('main a[href^="/"]:not([href^="/free-quote"])')) assert.ok(fs.existsSync(`${a.getAttribute('href').slice(1)}.html`), a.href);
    const form = new JSDOM(fs.readFileSync('free-quote.html', 'utf8'), { url: d.querySelector('.hub-actions a').href, runScripts: 'outside-only' });
    for (const script of form.window.document.querySelectorAll('script:not([src])')) form.window.eval(script.textContent);
    assert.equal(form.window.document.querySelector('input[name="Service"]:checked').value, value);
    assert.equal(form.window.document.querySelector('input[name="Inquiry Source Page"]').value, `/${slug}`);
    form.window.close(); page.window.close();
  });
}
test('kitchen, bathroom, basement and addition pages say who holds the license', () => {
  for (const slug of ['kitchen-remodel-cost-alpharetta-ga', 'bathroom-remodel-cost-alpharetta-ga', 'basement-finishing-cost-alpharetta-ga', 'home-additions-alpharetta-ga', 'framing-alpharetta-ga', 'basement-finishing-alpharetta-ga']) {
    assert.match(fs.readFileSync(`${slug}.html`, 'utf8'), /is not a licensed general contractor/, slug);
  }
});
test('price calculator multiplies size by the published range', () => {
  for (const slug of ['basement-finishing-cost-alpharetta-ga', 'hardwood-floor-refinishing-cost', 'house-painting-cost-alpharetta-ga', 'cabinet-countertop-cost', 'deck-cost-alpharetta-ga', 'countertops-alpharetta-ga', 'framing-alpharetta-ga', 'marble-bathroom-installation-alpharetta-ga', 'home-additions-alpharetta-ga', 'trim-carpentry-alpharetta-ga']) {
    const html = fs.readFileSync(`${slug}.html`, 'utf8');
    assert.ok(html.includes('./js/cost-calculator.js'), slug);
    const w = new JSDOM(html, { runScripts: 'outside-only' }).window;
    w.eval(fs.readFileSync('js/cost-calculator.js', 'utf8'));
    const size = w.document.querySelector('#calc-size'), option = w.document.querySelector('#calc-type').selectedOptions[0];
    size.value = '100'; size.dispatchEvent(new w.Event('input'));
    const money = (n) => '$' + Math.round(n * 100).toLocaleString('en-US');
    assert.equal(w.document.querySelector('.calc-result').textContent, `${money(option.dataset.low)} to ${money(option.dataset.high)}`);
    size.value = ''; size.dispatchEvent(new w.Event('input'));
    assert.match(w.document.querySelector('.calc-result').textContent, /Enter a size/);
    w.close();
  }
});
test('every service page links to the Alpharetta homeowner services', () => {
  for (const file of fs.readdirSync('.').filter((f) => f.endsWith('.html'))) {
    const html = fs.readFileSync(file, 'utf8');
    if (!html.includes('class="service-links"')) continue;
    const links = [...new JSDOM(html).window.document.querySelectorAll('.service-links a')].map((a) => a.getAttribute('href'));
    assert.equal(links.length, 24, file);
    for (const href of links) assert.ok(fs.existsSync(`${href.slice(1)}.html`), href);
  }
});

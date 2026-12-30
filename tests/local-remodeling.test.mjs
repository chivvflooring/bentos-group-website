import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const site = 'https://bentos-group.com';
const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
const redirects = read('_redirects').split(/\r?\n/).map(line => line.trim().split(/\s+/));
const form = read('free-quote.html');
const events = read('js/lead-events.js');

for (const service of ['kitchen', 'bathroom']) {
  const hub = read(service === 'kitchen' ? 'kitchen-remodeling-service.html' : 'shower-reconstruction.html');
  for (const city of ['alpharetta', 'cumming', 'johns-creek', 'roswell', 'sandy-springs']) {
    const extra = city !== 'sandy-springs' ? '' : service === 'kitchen' ? '-cabinet' : '-shower';
    const slug = service + extra + '-remodeling-' + city + '-ga';
    const path = '/' + slug;
    test(slug + ' has one canonical route and a measurable estimate path', () => {
      assert.deepEqual(urls.filter(url => url === site + path), [site + path]);
      assert.deepEqual(redirects.filter(rule => rule[0] === path + '.html'), [[path + '.html', path, '301!']]);
      assert.ok(hub.includes('href="' + path + '"'));
      const { window } = new JSDOM(read(slug + '.html'), { url: site + path, runScripts: 'outside-only' });
      const doc = window.document;
      assert.deepEqual([...doc.querySelectorAll('link[rel=canonical]')].map(link => link.href), [site + path]);
      assert.doesNotMatch(doc.querySelector('meta[name=robots]')?.content || '', /noindex/i);
      assert.ok(doc.querySelector('script[src$="lead-events.js"]'));
      window.eval(events);
      const links = [...doc.querySelectorAll('a[href*="/free-quote"]')];
      assert.ok(links.length);
      for (const link of links) {
        const url = new URL(link.href);
        assert.equal(url.origin + url.pathname, site + '/free-quote');
        for (const [key, value] of Object.entries({ city, service })) {
          assert.deepEqual(url.searchParams.getAll(key), [value]);
        }
      }
      // A click measures interest. It must never count as an accepted quote.
      doc.addEventListener('click', e => e.preventDefault());
      links[0].click();
      assert.equal(window.dataLayer.filter(row => row.event === 'estimate_cta_click' &&
        row.page_path === path && row.project_service === service).length, 1);
      assert.ok(!window.dataLayer.some(row => row.event === 'generate_lead'));
      for (const href of new Set(links.map(link => link.href))) {
        const quote = new JSDOM(form, { url: href, runScripts: 'outside-only' }).window;
        const page = quote.document;
        for (const script of page.querySelectorAll('script:not([src]):not([type])')) quote.eval(script.textContent);
        assert.equal(page.querySelector('[name="Inquiry Source Page"]').value, path);
        assert.equal(page.querySelector('[name="Service"]:checked').value,
          service === 'kitchen' ? 'Kitchen Remodeling' : 'Bathroom Remodeling');
        assert.equal(page.getElementById('location').value, '');
        page.getElementById('use-page-city').click();
        assert.equal(page.getElementById('location').value.toLowerCase(), city.replaceAll('-', ' ') + ', ga');
        quote.close();
      }
      window.close();
    });
  }
}

test('retired services and URL aliases stay out of the page sitemap', () => {
  assert.ok(urls.length);
  assert.equal(new Set(urls).size, urls.length);
  for (const url of urls) {
    const { pathname, origin } = new URL(url);
    assert.equal(origin, site);
    assert.doesNotMatch(pathname, /\.html$/);
    assert.ok(!redirects.some(rule => rule[0] === pathname), url);
    assert.ok(read((pathname === '/' ? 'index' : pathname.slice(1)) + '.html').length);
  }
});

// Budget helper: compares a visitor's budget with the published ranges in the
// tables on this page. Nothing is sent or tracked; a short summary stays in this
// browser tab and fills the estimate form only if the visitor opens it.
(function () {
  const form = document.querySelector('.budget-form');
  const results = document.querySelector('.budget-results');
  const need = document.getElementById('need'), size = document.getElementById('room-size'), budget = document.getElementById('budget-amount');
  const sizeRow = document.getElementById('size-row');
  const quoteLinks = document.querySelectorAll('a[href^="/free-quote"]');
  const money = value => '$' + Math.round(value).toLocaleString('en-US');
  const LABELS = { fits: 'Fits your budget', maybe: 'Possible, depending on size and choices', over: 'Above your budget for now' };
  const room = () => document.getElementById(need.value);
  const make = (tag, text, className) => {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  };

  function showSize() {
    const data = room().dataset;
    sizeRow.hidden = !data.size;
    if (!data.size) return;
    sizeRow.querySelector('label').textContent = data.sizeLabel;
    size.value = data.size;
  }

  function update() {
    const current = room(), amount = Number(budget.value), feet = Number(size.value), bySize = Boolean(current.dataset.size);
    form.querySelectorAll('.budget-picks button').forEach(button => button.setAttribute('aria-pressed', String(button.value === budget.value)));
    results.replaceChildren();
    try { sessionStorage.removeItem('bentos_budget_plan'); } catch (_) {}
    quoteLinks.forEach(link => {
      const url = new URL(link.getAttribute('href'), location.origin);
      url.searchParams.set('service', current.dataset.service);
      link.setAttribute('href', url.pathname + url.search);
    });
    if (!(amount > 0 && amount <= 1000000)) { results.append(make('p', 'Enter a budget between $1 and $1,000,000.')); return; }
    if (bySize && !(feet > 0 && feet <= 20000)) { results.append(make('p', 'Enter a size between 1 and 20,000 square feet.')); return; }

    const options = [...current.querySelectorAll('tbody tr')].map(row => {
      const times = row.hasAttribute('data-per-foot') ? feet : 1;
      const low = row.dataset.low * times, high = row.dataset.high * times;
      return { name: row.cells[0].textContent, note: row.cells[2].textContent, low, high, fit: high <= amount ? 'fits' : low <= amount ? 'maybe' : 'over' };
    });
    const inReach = options.filter(option => option.fit !== 'over');
    const list = document.createElement('ul');
    for (const fit of ['fits', 'maybe', 'over']) {
      for (const option of options.filter(item => item.fit === fit)) {
        const item = document.createElement('li');
        item.dataset.fit = fit;
        item.append(make('span', LABELS[fit], 'fit-label'), make('strong', option.name + ': ' + money(option.low) + ' to ' + money(option.high)), make('span', option.note));
        list.append(item);
      }
    }
    const heading = inReach.length
      ? inReach.length + ' of ' + options.length + ' options may work with ' + money(amount)
      : 'These published prices start above ' + money(amount);
    const links = document.createElement('p');
    const quote = make('a', 'Ask Bento’s Group for a price', 'primary-button');
    quote.href = '/free-quote?service=' + current.dataset.service + '&city=alpharetta&source=project-budget-helper';
    const guide = make('a', 'See the details');
    guide.href = current.dataset.guide;
    links.className = 'budget-next';
    links.append(quote, guide);
    results.append(make('h3', heading), make('p', current.querySelector('.room-advice').textContent));
    if (!inReach.length) results.append(make('p', 'A smaller area, a repair or doing the work in steps may still be possible. Send photos and ask.'));
    results.append(list, links);

    try {
      sessionStorage.setItem('bentos_budget_plan', JSON.stringify({
        budget: amount,
        notes: need.selectedOptions[0].textContent + '. I want to stay around ' + money(amount) + (bySize ? '. Approximate size: ' + feet + ' sq ft' : '') + '.'
      }));
    } catch (_) { /* The estimate form simply opens empty. */ }
  }

  form.addEventListener('submit', event => event.preventDefault());
  need.addEventListener('change', () => { showSize(); update(); });
  size.addEventListener('input', update);
  budget.addEventListener('input', update);
  form.querySelectorAll('.budget-picks button').forEach(button => button.addEventListener('click', () => { budget.value = button.value; update(); }));

  const params = new URLSearchParams(location.search);
  if ([...need.options].some(option => option.value === params.get('need'))) need.value = params.get('need');
  if (/^[1-9]\d{0,6}$/.test(params.get('budget') || '')) budget.value = params.get('budget');
  showSize();
  update();
  form.hidden = results.hidden = false;
})();

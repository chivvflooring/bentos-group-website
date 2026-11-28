const $ = id => document.getElementById(id);
const access = $('access');
const update = $('update');
const stage = update.elements.stage;
const issueReferral = $('issue-referral');

let token = '';
let selectedId = '';
let session = new AbortController();

function reset() {
  session.abort();
  session = new AbortController();
  token = '';
  selectedId = '';
  $('dashboard').hidden = true;
  $('detail').hidden = true;
  $('lock').hidden = true;
  for (const id of ['metrics', 'breakdowns', 'projects', 'lead', 'status']) $(id).replaceChildren();
  update.reset();
  issueReferral.reset();
  $('issued-link').value = '';
  $('referral-result').hidden = true;
}

async function api(query = {}, data, method = data ? 'PATCH' : 'GET') {
  const response = await fetch('/.netlify/functions/lead-operations?' + new URLSearchParams(query), {
    headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
    method,
    body: data && JSON.stringify(data),
    cache: 'no-store',
    redirect: 'error',
    signal: session.signal
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed');
  return result;
}

function textElement(tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}

function displayPairs(target, pairs) {
  target.replaceChildren(...pairs.flatMap(([label, value]) =>
    [textElement('dt', label), textElement('dd', value ?? 'Unknown')]));
}

const dollars = cents => new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(cents / 100);

async function load() {
  const month = $('period').elements.month.value;
  const [report, projects, eligible] = await Promise.all([
    api({month}), api({view: 'pipeline', month}), api({view: 'follow-up'})
  ]);
  const due = new Set(eligible.map(({id}) => id));
  const rolling = report.rolling30Days;
  displayPairs($('metrics'), [
    ['Qualified leads from search, Maps or AI', rolling.qualifiedOrganic + ' / ' + report.targets.qualified],
    ['Appointments', rolling.appointment], ['Estimates', rolling.estimate + ' / ' + report.targets.estimate],
    ['Signed organic contracts', rolling.signedOrganic + ' / ' + report.targets.signed],
    ['All signed jobs', rolling.signed], ['Cash collected', dollars(rolling.revenueCents)],
    ['Completed jobs with reconciled costs', rolling.closedJobs],
    ['Gross profit on reconciled jobs', rolling.closedJobs ? dollars(rolling.grossProfitCents) : 'Unknown'],
    ['Repeat-customer projects', rolling.repeatCustomers], ['Follow-ups eligible', eligible.length],
    ['Notifications pending', rolling.pendingNotification],
    ['Owner emails delivered', rolling.notification.delivered], ['Customer acknowledgments delivered', rolling.acknowledgment.delivered],
    ['Acknowledgments with recorded clicks', rolling.acknowledgment.clicked]
  ]);
  $('breakdowns').replaceChildren(...[
    ['By staff-classified channel', rolling.byChannel, true], ['By public campaign label', rolling.byCampaign, true],
    ['By service', rolling.byService, false]
  ].map(([title, rows, showRevenue]) => {
    const section = document.createElement('section');
    const list = document.createElement('ul');
    for (const row of rows || []) {
      const rates = row.received ? (100 * row.cohortEstimate / row.received).toFixed(0) + '% estimated, ' +
        (100 * row.cohortSigned / row.received).toFixed(0) + '% signed' : 'no new projects in period';
      const stages = row.qualified + ' qualified · ' + row.estimate + ' estimates · ' + row.signed + ' signed';
      const revenue = showRevenue ? ' · ' + dollars(row.revenueCents || 0) + ' received revenue' : '';
      list.append(textElement('li', row.label + ' · ' + row.received + ' received · ' + stages + revenue + ' · ' + rates));
    }
    section.append(textElement('h3', title), list);
    return section;
  }));
  $('projects').replaceChildren(...projects.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)).map(project => {
    const item = document.createElement('li');
    const button = textElement('button', 'Open project');
    button.type = 'button';
    button.addEventListener('click', () => run(() => openProject(project.id)));
    const flags = [project.test && 'Test', project.excluded && 'Excluded', due.has(project.id) && 'Follow-up eligible'].filter(Boolean);
    item.append(textElement('span', [project.receivedAt.slice(0, 10), project.location, project.categories.join(', '), ...flags].join(' · ') + ' '), button);
    return item;
  }));
  $('dashboard').hidden = false;
  $('lock').hidden = false;
}

async function openProject(id) {
  const lead = await api({id});
  selectedId = lead.id;
  displayPairs($('lead'), [
    ['Project', lead.categories.join(', ')], ['Location', lead.location], ['Customer', lead.name],
    ['Email', lead.email], ['Phone', lead.phone], ['Preferred contact', lead.contact], ['Scope', lead.scope],
    ['Source page or campaign', lead.utmSource || lead.campaign || lead.source],
    ['Customer-reported discovery', lead.reportedSource],
    ['Referral roster ID', lead.referral?.partnerId], ['Referral review status', lead.referral?.status],
    ['Staff-classified channel', lead.channel], ['First human response', lead.firstResponseAt],
    ['Response time', lead.firstResponseAt ? Math.round((Date.parse(lead.firstResponseAt) - Date.parse(lead.receivedAt)) / 60_000) + ' minutes' : null],
    ['Last follow-up', lead.lastFollowUpAt],
    ['Earned job revenue', lead.closeout ? dollars(lead.closeout.jobRevenueCents) : null],
    ['Direct job costs', lead.closeout ? dollars(lead.closeout.directCostCents) : null],
    ['Job gross profit', lead.closeout ? dollars(lead.closeout.jobRevenueCents - lead.closeout.directCostCents) : null],
    ...Object.entries(lead.milestones), ...Object.entries(lead.projectDetails || {})
  ]);
  update.reset();
  update.elements.channel.value = lead.channel || 'unknown';
  update.elements.repeat.checked = Boolean(lead.repeatCustomer);
  if (lead.closeout) {
    update.elements.jobRevenue.value = lead.closeout.jobRevenueCents / 100;
    update.elements.directCost.value = lead.closeout.directCostCents / 100;
  }
  toggleAction();
  $('detail').hidden = false;
  $('detail').scrollIntoView({block: 'nearest'});
}

function toggleAction() {
  $('classification').hidden = stage.value !== 'classify';
  $('payment').hidden = stage.value !== 'revenue';
  $('closeout').hidden = $('closeout').disabled = stage.value !== 'closeout';
}

async function run(action) {
  try {
    $('status').textContent = 'Working…';
    await action();
    $('status').textContent = '';
  } catch (error) {
    if (error.name !== 'AbortError') $('status').textContent = error.message;
  }
}

access.addEventListener('submit', event => {
  event.preventDefault();
  reset();
  token = access.elements.token.value;
  access.reset();
  run(load);
});
issueReferral.addEventListener('submit', event => {
  event.preventDefault();
  const submit = issueReferral.querySelector('button[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  $('issued-link').value = '';
  $('referral-result').hidden = true;
  run(async () => {
    try {
      const {path} = await api({view: 'referral-code'}, {partnerId: issueReferral.elements.partnerId.value}, 'POST');
      if (typeof path !== 'string' || !/^\/referral\?ref=[a-f0-9]{32}$/.test(path)) throw new Error('Referral link was not confirmed');
      $('issued-link').value = new URL(path, location.origin).href;
      $('referral-result').hidden = false;
      $('issued-link').focus();
      $('issued-link').select();
    } finally {
      submit.disabled = false;
    }
  });
});
$('lock').addEventListener('click', reset);
window.addEventListener('pagehide', reset);
$('period').elements.month.value = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', timeZone: 'America/New_York'
}).format(new Date());
$('period').addEventListener('submit', event => {
  event.preventDefault();
  $('detail').hidden = true;
  run(load);
});
stage.addEventListener('change', toggleAction);
update.addEventListener('submit', event => {
  event.preventDefault();
  const {channel, repeat, amount, paymentId, jobRevenue, directCost} = update.elements;
  const data = {id: selectedId, stage: stage.value};
  if (stage.value === 'classify') Object.assign(data, {channel: channel.value, repeatCustomer: repeat.checked});
  if (stage.value === 'revenue') Object.assign(data, {cents: Math.round(Number(amount.value) * 100), paymentId: paymentId.value});
  if (stage.value === 'closeout') Object.assign(data, {
    jobRevenueCents: Math.round(Number(jobRevenue.value) * 100),
    directCostCents: Math.round(Number(directCost.value) * 100)
  });
  if (stage.value === 'exclude' && !window.confirm('Exclude this project from sales reporting?')) return;
  run(async () => {
    await api({}, data);
    await load();
    await openProject(data.id);
  });
});

// Lead events: send to the configured GA4 property on the production domain.
(function () {
  // Shared, public campaign labels, never visitor IDs. Carry only a known label
  // along internal page links; no cookies, storage or cross-site identification.
  // A label describes a link, not proof that a paid impression/click occurred.
  const campaigns = new Map([
    ['chatgpt-organic', 'ChatGPT search — Organic'],
    ['instagram-profile-organic', 'Instagram organic — Profile'],
    ['nextdoor-profile-organic', 'Nextdoor organic — Business profile'],
    ['google-business-profile', 'Google Business Profile — Website link'],
    ['flooring-instagram-organic', 'Instagram organic — Flooring'],
    ['flooring-facebook-organic', 'Facebook organic — Flooring'],
    ['flooring-google-business', 'Google Business Profile — Flooring'],
    ['flooring-nextdoor-organic', 'Nextdoor organic — Flooring'],
    ['flooring-meta-retargeting', 'Meta retargeting link — Flooring'],
    ['flooring-google-search', 'Google Search ad link — Flooring']
  ]);
  const landingParams = new URLSearchParams(window.location.search);
  const campaignValues = landingParams.getAll('campaign');
  // OpenAI appends this exact UTM source to ChatGPT search referral URLs.
  // Preserve only the documented public value so quote notifications can
  // distinguish an AI-search referral without carrying arbitrary query text.
  const chatgptSearch = (() => {
    const values = landingParams.getAll('utm_source');
    return values.length === 1 && values[0].toLowerCase() === 'chatgpt.com';
  })();
  // Recognize only the exact public profile link; never carry arbitrary UTM text.
  const instagramProfile = [['utm_source', 'instagram'], ['utm_medium', 'organic_social'], ['utm_campaign', 'profile']]
    .every(([key, value]) => {
      const values = landingParams.getAll(key);
      return values.length === 1 && values[0] === value;
    });
  const nextdoorProfile = [['utm_source', 'nextdoor'], ['utm_medium', 'organic_social'], ['utm_campaign', 'business_profile']]
    .every(([key, value]) => {
      const values = landingParams.getAll(key);
      return values.length === 1 && values[0] === value;
    });
  // Exact website link shown on the Google Business Profile.
  const googleProfile = [['utm_source', 'google'], ['utm_medium', 'organic'], ['utm_campaign', 'google_business_profile']]
    .every(([key, value]) => {
      const values = landingParams.getAll(key);
      return values.length === 1 && values[0] === value;
    });
  // Exact public link from the approved October 27 flooring post. A matching
  // label identifies this link only; it does not establish lead quality or revenue.
  const nextdoorFlooringPost = window.location.pathname.replace(/\.html$/, '') === '/flooring' &&
    [['utm_source', 'nextdoor'], ['utm_medium', 'organic_social'], ['utm_campaign', 'hardwood_oct27']]
      .every(([key, value]) => {
        const values = landingParams.getAll(key);
        return values.length === 1 && values[0] === value;
      });
  const campaignId = campaignValues.length === 1 && campaigns.has(campaignValues[0])
    ? campaignValues[0]
    : campaignValues.length === 0 && chatgptSearch ? 'chatgpt-organic'
    : campaignValues.length === 0 && instagramProfile ? 'instagram-profile-organic'
    : campaignValues.length === 0 && googleProfile ? 'google-business-profile'
    : campaignValues.length === 0 && nextdoorProfile ? 'nextdoor-profile-organic'
    : campaignValues.length === 0 && nextdoorFlooringPost ? 'flooring-nextdoor-organic' : '';

  function decorateCampaignLink(link) {
    if (!campaignId || link.hasAttribute('download')) return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#')) return;
    try {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin || !/^https?:$/.test(url.protocol)) return;
      if (!/^\/(?:[a-z0-9/_-]+)?(?:\.html)?$/i.test(url.pathname) || /^\/admin(?:\/|$)/i.test(url.pathname)) return;
      // An explicitly tagged destination takes precedence over the incoming link.
      if (url.searchParams.has('campaign')) return;
      url.searchParams.set('campaign', campaignId);
      link.setAttribute('href', url.pathname + url.search + url.hash);
    } catch (_) { /* Leave invalid or non-page links unchanged. */ }
  }

  function addCampaignContext() {
    if (!campaignId) return;
    document.querySelectorAll('a[href]').forEach(decorateCampaignLink);
    const form = document.getElementById('reformaForm');
    if (!form || form.querySelector('input[name="Campaign Tag"]')) return;
    for (const [name, value] of [['Campaign Tag', campaignId], ['Campaign Label', campaigns.get(campaignId)]]) {
      const input = document.createElement('input');
      input.type = 'hidden'; input.name = name; input.value = value;
      form.appendChild(input);
    }
  }

  const allowed = new Set(['estimate_cta_click', 'estimate_form_attempt', 'estimate_form_start', 'estimate_form_error', 'generate_lead', 'quote_test_success', 'phone_click', 'text_click', 'email_click', 'interest_signup', 'project_video_play', 'booking_click', 'punch_list_submitted', 'punch_list_test_success', 'estimate_form_accepted']);
  const leadStatuses = new Set(['new', 'returning', 'repeat', 'review']);
  const leadServices = new Set(['painting', 'decks_porches', 'hardwood_installation', 'hardwood_refinishing', 'lvp_engineered', 'flooring_other', 'cabinet_painting', 'cabinet_replacement', 'cabinetry', 'kitchen', 'bathroom', 'shower_repair', 'repairs', 'basement', 'home_addition', 'roofing', 'new_construction', 'site_development', 'full_renovation', 'outdoor', 'exterior_repairs', 'gutters', 'punch_list', 'not_selected']);
  const services = new Set(['new-construction', 'full-renovation', 'site-development', 'flooring', 'kitchen', 'bathroom', 'painting', 'roofing', 'home-addition', 'decks', 'basement', 'gutters', 'exterior-repairs']);
  const topics = new Set(['new-construction', 'renovations', 'site-development', 'flooring', 'bathrooms', 'kitchens', 'painting', 'decks', 'home-care']);
  const leadCategories = new Set(['new-construction', 'site-development', 'renovations', 'kitchens', 'bathrooms', 'flooring', 'other']);
  window.bentosTrack = function (event, details = {}) {
    if (!allowed.has(event)) return;
    const pathname = window.location.pathname;
    const page = /^\/[a-z0-9/_.-]*$/i.test(pathname) ? pathname : '/';
    window.dataLayer = window.dataLayer || [];
    // Never include names, contact details, project text, query strings or link destinations.
    const params = { page_path: page };
    if (campaignId) params.bentos_campaign = campaignId;
    if (services.has(details.project_service)) params.project_service = details.project_service;
    if (topics.has(details.interest_topic)) params.interest_topic = details.interest_topic;
    if (event === 'generate_lead' && leadCategories.has(details.lead_category)) params.lead_category = details.lead_category;
    if (leadServices.has(details.lead_service)) params.lead_service = details.lead_service;
    if (event === 'estimate_form_accepted' && leadStatuses.has(details.lead_status)) params.lead_status = details.lead_status;
    if (event === 'estimate_form_error' && ['validation', 'delivery'].includes(details.error_type)) params.error_type = details.error_type;
    window.dataLayer.push({ event, ...params });
    if (window.bentosAnalyticsReady && typeof window.gtag === 'function') {
      window.gtag('event', event, { send_to: 'G-XRBMTBNP58', ...params });
      // The existing Ads conversion imports this event. Send it only after
      // provider acceptance, never from a success URL or a contact-button click.
      if (event === 'generate_lead') {
        window.gtag('event', 'ads_conversion_Request_quote_1', {
          send_to: 'G-XRBMTBNP58', page_path: page
        });
      }
    }
  };
  // Accepted by the server is not the same as a new customer. Every real delivery is
  // recorded as estimate_form_accepted; only a first request that does not look like a
  // test, spam or a sales pitch also counts as a conversion. Whether a lead is
  // qualified is decided by the owner after speaking with the customer.
  const countedKey = 'bentos_lead_counted';
  const countedDays = 30;
  let countedHere = false;
  function alreadyCounted() {
    if (countedHere) return true;
    try {
      const at = Number(window.localStorage.getItem(countedKey));
      return at > 0 && Date.now() - at < countedDays * 86400000;
    } catch (_) { return false; }
  }
  function rememberCounted() {
    countedHere = true;
    try {
      // Only a date, and only for visitors who accepted optional cookies.
      if (window.localStorage.getItem('bentos_cookie_choice') === 'accept') window.localStorage.setItem(countedKey, String(Date.now()));
    } catch (_) { /* Reporting must never affect a request. */ }
  }
  window.bentosTrackAccepted = function (event, details = {}) {
    const label = String(details.name || '').replace(/[—–-]+/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
    const service = { lead_category: details.lead_category, lead_service: details.lead_service };
    if (details.lead === 'test' || label.startsWith('SYSTEM TEST NOT A CUSTOMER')) {
      window.bentosTrack(event === 'punch_list_submitted' ? 'punch_list_test_success' : 'quote_test_success', service);
      return;
    }
    const status = details.lead === 'review' ? 'review' : details.returning ? 'returning' : alreadyCounted() ? 'repeat' : 'new';
    window.bentosTrack('estimate_form_accepted', { ...service, lead_status: status });
    if (status !== 'new') return;
    rememberCounted();
    window.bentosTrack(event, service);
  };
  window.bentosTrackQuote = function (form, lead) {
    // These explicitly labeled owner QA requests exercise delivery without
    // becoming business leads. Inspect locally; never forward these fields.
    window.bentosTrackAccepted('generate_lead', {
      name: form.querySelector('#client-name')?.value,
      returning: form.querySelector('#discovery-source')?.value === 'I am a past customer',
      lead,
      lead_category: window.bentosLeadCategory?.(form) || 'other',
      lead_service: window.bentosLeadService?.(form)
    });
  };
  document.addEventListener('click', function (event) {
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    decorateCampaignLink(link);
    const href = link.getAttribute('href');
    if (href.startsWith('tel:')) window.bentosTrack('phone_click');
    else if (href.startsWith('sms:')) window.bentosTrack('text_click');
    else if (href.startsWith('mailto:')) window.bentosTrack('email_click');
    else {
      try {
        const url = new URL(href, window.location.href);
        if (url.origin === 'https://calendar.google.com' && url.pathname === '/calendar/u/0/appointments/schedules/AcZssZ0WzFNYeLnSrqZ7bTHH7KuuMQJz7Uwdghut5WXWOweOw7VPk9SiM-dgWpv6QFMz3T6HQTDRIA0L' && link.hasAttribute('data-booking-service')) {
          window.bentosTrack('booking_click', { project_service: link.dataset.bookingService });
        } else if (url.origin === window.location.origin && /^\/free-quote(?:\.html)?\/?$/.test(url.pathname)) {
          const values = url.searchParams.getAll('service');
          window.bentosTrack('estimate_cta_click', { project_service: values.length === 1 ? values[0] : undefined });
        }
      } catch (_) { /* Invalid links must not interfere with navigation. */ }
    }
  });
  document.addEventListener('play', function (event) {
    if (event.target?.matches?.('video[data-video-topic]')) {
      window.bentosTrack('project_video_play', { interest_topic: event.target.dataset.videoTopic });
    }
  }, true);

  function inferService(path) {
    const serviceRules = [
      [/roof/, 'roofing'],
      [/(custom-home|new-construction)/, 'new-construction'],
      [/home-addition/, 'home-addition'],
      [/(kitchen|cabinet)/, 'kitchen'],
      [/(bathroom|shower-reconstruction)/, 'bathroom'],
      [/basement/, 'basement'],
      [/floor/, 'flooring'],
      [/paint/, 'painting'],
      [/deck/, 'decks']
    ];
    return serviceRules.find(([pattern]) => pattern.test(path))?.[1] || '';
  }

  // Name only a city that the page itself is about. The estimate page offers it
  // as a choice; the customer confirms where the project is.
  function inferCity(path) {
    if (path === '/remodeling-buckhead-atlanta') return 'buckhead';
    return path.match(/-(canton|roswell|alpharetta|johns-creek|cumming|sandy-springs|milton)-ga$/)?.[1] || '';
  }

  // Give every public content page a direct mobile path to call, text, or request an estimate.
  // Pages with a purpose-built action bar keep their existing, more specific version.
  function addMobileLeadActions() {
    if (document.querySelector('.mobile-lead-actions') || document.body?.dataset.disableLeadBar === 'true') return;

    const path = window.location.pathname.toLowerCase().replace(/\.html$/, '');
    if (/^\/(free-quote|404|admin)(\/|$)/.test(path)) return;
    const service = inferService(path);
    const source = path.replace(/^\/+|\/+$/g, '').replace(/[^a-z0-9-]/g, '') || 'home';
    const quote = new URL('/free-quote', window.location.origin);
    if (service) quote.searchParams.set('service', service);
    const city = inferCity(path);
    if (city) quote.searchParams.set('city', city);
    quote.searchParams.set('source', source);

    const bar = document.createElement('nav');
    bar.className = 'mobile-lead-actions universal-lead-actions';
    bar.setAttribute('aria-label', 'Quick contact');
    bar.innerHTML = '<a href="tel:+16785717028">Call</a><a href="sms:+16785717028">Text</a><a class="mobile-estimate" href="' + quote.pathname + quote.search + '">Request Estimate</a>';
    document.body.appendChild(bar);

    if (!document.getElementById('universal-lead-actions-style')) {
      const style = document.createElement('style');
      style.id = 'universal-lead-actions-style';
      style.textContent = '@media(max-width:700px){body{padding-bottom:calc(4.25rem + env(safe-area-inset-bottom))}.universal-lead-actions{position:fixed;right:0;bottom:0;left:0;z-index:110;display:grid!important;grid-template-columns:.8fr .8fr 1.4fr;gap:1px;padding:.4rem max(.4rem,env(safe-area-inset-right)) calc(.4rem + env(safe-area-inset-bottom)) max(.4rem,env(safe-area-inset-left));background:#fff;box-shadow:0 -4px 18px rgb(0 0 0 / 18%)}.universal-lead-actions a{display:flex;min-height:48px;align-items:center;justify-content:center;padding:.65rem .4rem;border:2px solid #2c5531;background:#fff;color:#214126;font-size:.84rem;font-weight:700;line-height:1.1;text-align:center;text-decoration:none}.universal-lead-actions .mobile-estimate{background:#2c5531;color:#fff}}@media(min-width:701px){.universal-lead-actions{display:none}}';
      document.head.appendChild(style);
    }
  }

  // Offer an easy next step without blocking content or collecting personal data.
  // The estimate page handles contact details, consent and provider validation.
  function addProjectPlanner() {
    if (document.querySelector('.project-planner') || document.body?.dataset.disableLeadBar === 'true') return;
    const path = window.location.pathname.toLowerCase().replace(/\.html$/, '');
    if (/^\/(free-quote|404|admin)(\/|$)/.test(path)) return;

    const planner = document.createElement('aside');
    planner.className = 'project-planner';
    planner.setAttribute('aria-label', 'Project planning help');
    planner.innerHTML = '<button class="project-planner__toggle" type="button" aria-expanded="false" aria-controls="project-planner-panel"><span aria-hidden="true">✦</span> Plan your project</button>' +
      '<div class="project-planner__panel" id="project-planner-panel" hidden>' +
      '<button class="project-planner__close" type="button" aria-label="Close project planner">×</button>' +
      '<p class="project-planner__eyebrow">Not sure where to start?</p>' +
      '<strong>Tell us what you are planning.</strong>' +
      '<p>Share your project details when you are ready. Browsing the site does not add you to a marketing list.</p>' +
      '<a href="/free-quote?source=project-helper">Start my project request</a>' +
      '<small>Prefer a conversation? <a href="tel:+16785717028">Call Bento’s Group</a> · <a href="sms:+16785717028">Text photos</a></small>' +
      '</div>';
    document.body.appendChild(planner);

    const service = inferService(path);
    const requestLink = planner.querySelector('a[href^="/free-quote"]');
    if (service) requestLink.setAttribute('href', requestLink.getAttribute('href') + '&service=' + encodeURIComponent(service));

    const toggle = planner.querySelector('.project-planner__toggle');
    const panel = planner.querySelector('.project-planner__panel');
    const close = planner.querySelector('.project-planner__close');
    function setOpen(open) {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) close.focus();
      else toggle.focus();
    }
    toggle.addEventListener('click', () => setOpen(panel.hidden));
    close.addEventListener('click', () => setOpen(false));
    planner.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) setOpen(false);
    });

    if (!document.getElementById('project-planner-style')) {
      const style = document.createElement('style');
      style.id = 'project-planner-style';
      style.textContent = '.project-planner{position:fixed;right:1.25rem;bottom:1.25rem;z-index:105;font-family:Arial,sans-serif}.project-planner__toggle{display:flex;gap:.55rem;align-items:center;padding:.85rem 1.1rem;border:0;border-radius:999px;background:#2c5531;color:#fff;box-shadow:0 6px 24px rgb(0 0 0 / 24%);font-weight:700;cursor:pointer}.project-planner__toggle span{color:#e8c86b}.project-planner__panel{position:absolute;right:0;bottom:calc(100% + .75rem);width:min(22rem,calc(100vw - 2rem));padding:1.35rem;border:1px solid #d8dfd4;border-radius:1rem;background:#fff;color:#1d2a20;box-shadow:0 12px 38px rgb(0 0 0 / 22%)}.project-planner__panel[hidden]{display:none}.project-planner__panel strong{display:block;padding-right:1.5rem;font:700 1.25rem/1.25 Georgia,serif}.project-planner__panel p{margin:.7rem 0 1rem;line-height:1.5}.project-planner__panel>a{display:block;padding:.8rem;border-radius:.35rem;background:#2c5531;color:#fff;font-weight:700;text-align:center;text-decoration:none}.project-planner__panel small{display:block;margin-top:.8rem;text-align:center}.project-planner__panel small a{color:#214126;font-weight:700}.project-planner__eyebrow{margin:0 0 .35rem!important;color:#55715b;font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}.project-planner__close{position:absolute;top:.55rem;right:.65rem;border:0;background:transparent;color:#344c39;font-size:1.5rem;cursor:pointer}@media(max-width:700px){.project-planner{display:none}}';
      document.head.appendChild(style);
    }
  }

  function addQuoteDiagnostics() {
    const form = document.getElementById('reformaForm');
    if (!form || form.dataset.diagnosticsBound) return;
    form.dataset.diagnosticsBound = 'true';
    let started = false;
    function recordStart(event) {
      if (started || !event.target.matches('input:not([type=hidden]):not([name=_honey]), select, textarea')) return;
      started = true;
      window.bentosTrack('estimate_form_start');
    }
    form.addEventListener('input', recordStart);
    form.addEventListener('change', recordStart);
    // Native constraint validation can block submit before either submit handler runs.
    let invalidInThisTurn = false;
    form.addEventListener('invalid', event => {
      const section = event.target.closest('details');
      if (section) section.open = true;
      if (invalidInThisTurn) return;
      invalidInThisTurn = true;
      window.bentosTrack('estimate_form_error', { error_type: 'validation' });
      queueMicrotask(() => { invalidInThisTurn = false; });
    }, true);
  }

  function addLeadTools() {
    // Mobile contact actions and the desktop planner replace browser-only chat.
    document.querySelectorAll('.chat-fab, .chat-container').forEach(element => element.remove());
    addQuoteDiagnostics();
    addMobileLeadActions();
    addProjectPlanner();
    addCampaignContext();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addLeadTools, { once: true });
  else addLeadTools();
})();

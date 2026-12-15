// IPONS 2027 optional statistics. A visit never gets an ID. The collector accepts numbers only.
(() => {
  'use strict';
  const schema = {"version":1,"zone":"Europe/Berlin","pages":["home","call","submit","programme","visit","register","committee","support","privacy","impressum"],"languages":["en","de","fr","es"],"sources":["direct","google","search","ipons","uci","charite","newsletter","committee","partner","linkedin","bluesky","facebook","instagram","mastodon","x","social","email","qr","academic","referral"],"campaigns":["none","launch","call","deadline","registration","programme","partnerships","travel","reminder"],"widths":["small","medium","large"],"actions":["view","form","partners","checkout","contact","travel","membership","language"],"keyActions":["form","partners","checkout"],"maxRange":90,"keepDays":365};
  const endpoint = "https://script.google.com/macros/s/AKfycbzyiveovHLEn_tJqj_dRJcbKAjZ1wuBDsRGwbkQHtsKt43BouWrPu1EWK4-lHB40AsV/exec";
  if (location.origin !== 'https://ipons2027.com' || !schema || !endpoint) return;
  const lang = schema.languages.indexOf(document.documentElement.lang);
  const path = location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
  const prefix = lang > 0 ? '/' + schema.languages[lang] : '';
  const slug = path.slice(prefix.length);
  const page = schema.pages.indexOf(slug.slice(1) || 'home');
  if (lang < 0 || page < 0 || path !== prefix + (page ? '/' + schema.pages[page] : '')) return;
  const byId = id => document.getElementById('stats-' + id);
  const panel = byId('choice'), settings = byId('settings'), allow = byId('allow'), decline = byId('decline');
  if (!panel || !settings || !allow || !decline) return;

  // Isolate deliberate live test requests and their consent state from real visitors.
  const test = Number(new URLSearchParams(location.search).get('ipons_test') === '1');
  const choiceKey = 'ipons27.choice.1', visitKey = 'ipons27.visit.1';
  const minute = () => Math.floor(Date.now() / 60000);
  const maxAge = 180 * 1440;
  let storage;
  try { storage = test ? window.sessionStorage : window.localStorage; } catch (_) {}
  function get(key) {
    try { return JSON.parse(storage.getItem(key)); } catch (_) { return null; }
  }
  function put(key, value) {
    try { storage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
  }
  function forget(key) {
    try { storage.removeItem(key); } catch (_) {}
  }
  function privacySignal() {
    return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  }
  let unavailable = false;
  function choice() {
    if (unavailable || privacySignal()) return 'no';
    const c = get(choiceKey);
    if (!c) return '';
    if (!['yes', 'no'].includes(c.value) || !Number.isSafeInteger(c.end) || c.end <= minute() || c.end > minute() + maxAge) {
      forget(choiceKey);
      forget(visitKey);
      return '';
    }
    return c.value;
  }
  function dayNumber(time) {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: schema.zone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(time * 60000));
    const part = name => Number(parts.find(x => x.type === name).value);
    return Date.UTC(part('year'), part('month') - 1, part('day')) / 86400000;
  }
  function attribution() {
    const params = new URLSearchParams(location.search);
    const code = name => (params.get(name) || '').toLowerCase();
    const known = (list, key) => Math.max(0, list.indexOf(key));
    const campaign = known(schema.campaigns, code('utm_campaign'));
    const tag = code('utm_source');
    let source = known(schema.sources, tag);
    if (!source && ['email','social','qr'].includes(code('utm_medium'))) source = known(schema.sources, code('utm_medium'));
    if (!source && document.referrer) {
      let host = '';
      try { host = new URL(document.referrer).hostname.toLowerCase(); } catch (_) {}
      const on = domain => host === domain || host.endsWith('.' + domain);
      if (host && !on('ipons2027.com')) {
        const channels = {
          ipons: ['ipons.online'], uci: ['uci.edu'], charite: ['charite.de'],
          search: ['bing.com', 'duckduckgo.com', 'yahoo.com', 'ecosia.org', 'brave.com', 'startpage.com'],
          linkedin: ['linkedin.com', 'lnkd.in'], bluesky: ['bsky.app'], facebook: ['facebook.com', 'fb.com'],
          instagram: ['instagram.com'], mastodon: ['mastodon.social'], x: ['x.com', 'twitter.com', 't.co'],
          email: ['mail.google.com', 'outlook.live.com', 'outlook.office.com', 'outlook.office365.com']
        };
        let bucket = Object.keys(channels).find(k => channels[k].some(on));
        if (!bucket && /^(?:www\.)?google\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)) bucket = 'google';
        if (!bucket && /(?:\.edu|\.ac\.uk|\.edu\.au|\.edu\.ph|\.ac\.at)$/.test(host)) bucket = 'academic';
        source = known(schema.sources, bucket || 'referral');
      }
    }
    return { source, campaign };
  }
  function send(action, state, start, gap, engaged, goal) {
    if (choice() !== 'yes') return;
    const payload = [schema.version, test, action, page, lang, state.source, state.campaign,
      state.width, +start, gap, +engaged, +goal];
    try {
      // Only a small plain-text POST. Do not send cookies, referrer, full URL, form contents or link text.
      // Fetch requires follow for cross-origin no-cors requests. Apps Script redirects the receipt.
      fetch(endpoint, { method: 'POST', mode: 'no-cors', credentials: 'omit', redirect: 'follow',
        referrerPolicy: 'no-referrer', keepalive: true, body: JSON.stringify(payload) }).catch(() => {});
    } catch (_) { /* A blocked counter must never interrupt reading or following a link. */ }
  }
  function previous(now) {
    const s = get(visitKey);
    if (!s || !Number.isSafeInteger(s.last) || s.last > now || now - s.last > maxAge ||
        !Number.isSafeInteger(s.source) || !schema.sources[s.source] ||
        !Number.isSafeInteger(s.campaign) || !schema.campaigns[s.campaign] ||
        !Number.isSafeInteger(s.width) || !schema.widths[s.width]) return null;
    return s;
  }
  let viewed = false;
  function view() {
    if (viewed || document.visibilityState !== 'visible' || document.prerendering || choice() !== 'yes') return;
    const now = minute(), old = previous(now);
    // An age bucket, sent only on the day's first view, lets the report count returning browsers
    // once per selected window. No date, timestamp, fingerprint or identifier leaves this browser.
    const gap = old ? Math.min(schema.maxRange, Math.max(0, dayNumber(now) - dayNumber(old.last))) : schema.maxRange + 1;
    const start = !old || now - old.last >= 30 || gap > 0;
    const state = start ? { ...attribution(), width: innerWidth < 640 ? 0 : innerWidth < 1024 ? 1 : 2,
      goal: false, engaged: false } : old;
    const engaged = !start && !state.engaged;
    state.last = now;
    if (engaged) state.engaged = true;
    if (!put(visitKey, state)) return;
    viewed = true;
    send(0, state, start, gap, engaged, false);
  }
  function actionFor(link) {
    if (link.hasAttribute('hreflang')) return 'language';
    const href = link.getAttribute('href');
    if (href === 'mailto:partners@ipons2027.com') return 'partners';
    if (href === 'mailto:contact@ipons2027.com') return 'contact';
    if (!href || !href.startsWith('https://')) return '';
    let url;
    try { url = new URL(href); } catch (_) { return ''; }
    if (schema.pages[page] === 'submit' && ['forms.cloud.microsoft', 'forms.office.com'].includes(url.hostname)) return 'form';
    if (schema.pages[page] === 'register' && url.hostname === 'pretix.eu') return 'checkout';
    if (schema.pages[page] === 'visit' && ['www.united.com','www.airfrance.com','www.airfrance.us','www.klm.com','www.klm.us'].includes(url.hostname)) return 'travel';
    if (url.hostname === 'ipons.online' && url.pathname === '/members/join-ipons/') return 'membership';
    return '';
  }
  function clicked(e) {
    if (!e.isTrusted || (e.type === 'auxclick' && e.button !== 1) || !viewed || choice() !== 'yes') return;
    const link = e.target.closest && e.target.closest('a[href]');
    const name = link && actionFor(link);
    if (!name) return;
    const now = minute(), s = previous(now);
    if (!s) return;
    const active = now - s.last < 30 && dayNumber(now) === dayNumber(s.last);
    const goal = active && !s.goal && schema.keyActions.includes(name);
    const engaged = active && !s.engaged;
    if (active) {
      s.engaged = true;
      if (goal) s.goal = true;
      s.last = now;
      put(visitKey, s);
    }
    send(schema.actions.indexOf(name), s, false, 0, engaged, goal);
  }

  let managing = false;
  function sync() {
    const value = choice();
    byId('on').hidden = value !== 'yes';
    byId('off').hidden = value === 'yes';
    const signal = privacySignal();
    settings.hidden = unavailable || signal;
    if (byId('signal')) byId('signal').hidden = !signal || unavailable;
    if (value !== 'yes') viewed = false;
    if (settings.hidden) { forget(visitKey); managing = false; }
    panel.hidden = !managing && !!value;
    settings.setAttribute('aria-expanded', String(!panel.hidden));
    if (value === 'yes') view();
  }
  function decide(value) {
    const returnFocus = managing;
    managing = false;
    if (value === 'no') forget(visitKey);
    if (!put(choiceKey, { value, end: minute() + maxAge })) {
      unavailable = true;
      forget(choiceKey);
      byId('unavailable').hidden = false;
      sync();
      return;
    }
    sync();
    if (returnFocus) settings.focus();
  }
  allow.addEventListener('click', () => decide('yes'));
  decline.addEventListener('click', () => decide('no'));
  settings.addEventListener('click', () => {
    if (managing) {
      managing = false;
      sync();
      return;
    }
    byId('slot').appendChild(panel);
    managing = true;
    sync();
    decline.focus();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
  document.addEventListener('prerenderingchange', view);
  window.addEventListener('storage', e => { if (!e.key || e.key === choiceKey) sync(); });
  window.addEventListener('pageshow', e => { if (e.persisted) { viewed = false; sync(); } });
  document.addEventListener('click', clicked, true);
  document.addEventListener('auxclick', clicked, true);
  sync();
})();

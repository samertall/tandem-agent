/* Tandem site behaviour: theme, header, menu, scrollspy, tabs, pricing, plan preview, waitlist form. More features live in extras.js. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;

  /* operating system: guess once, share with the demo */
  const guess = /Mac|iPhone|iPad/.test(navigator.userAgent) ? 'mac' : 'win';
  root.dataset.os = root.dataset.os || guess;

  /* theme */
  $$('[data-theme-toggle]').forEach((b) =>
    b.addEventListener('click', () => {
      const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      const next = dark ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('tandem-theme', next); } catch (e) {}
    })
  );

  /* sticky header border */
  const header = $('.site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-stuck', window.scrollY > 8);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* mobile menu */
  const mb = $('#menuBtn'), mn = $('#mobileNav');
  if (mb && mn) {
    const set = (open) => { mb.setAttribute('aria-expanded', String(open)); mn.hidden = !open; };
    mb.addEventListener('click', () => set(mb.getAttribute('aria-expanded') !== 'true'));
    mn.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !mn.hidden) { set(false); mb.focus(); } });
    matchMedia('(min-width: 960px)').addEventListener('change', (e) => { if (e.matches) set(false); });
  }

  /* scrollspy */
  const links = $$('nav.primary a[href^="#"]');
  if (links.length && 'IntersectionObserver' in window) {
    const map = new Map();
    links.forEach((a) => { const s = $(a.getAttribute('href')); if (s) map.set(s, a); });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => a.removeAttribute('aria-current'));
        map.get(en.target).setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((_, s) => io.observe(s));
  }

  /* tabs */
  $$('[data-tabs]').forEach((g) => {
    const tabs = $$('[role="tab"]', g), panels = $$('[role="tabpanel"]', g);
    const sel = (i) => {
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; });
      panels.forEach((p, j) => { p.hidden = i !== j; });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => sel(i));
      t.addEventListener('keydown', (e) => {
        let n = null;
        if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') n = 0;
        else if (e.key === 'End') n = tabs.length - 1;
        if (n !== null) { e.preventDefault(); sel(n); tabs[n].focus(); }
      });
    });
  });

  /* pricing */
  const prices = { pro: [20, 16], team: [40, 32] };
  const bill = $$('[data-bill]');
  bill.forEach((b) =>
    b.addEventListener('click', () => {
      const yearly = b.dataset.bill === 'yearly';
      bill.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $$('[data-price]').forEach((el) => { el.textContent = prices[el.dataset.price][yearly ? 1 : 0]; });
      $$('[data-per]').forEach((el) => { el.textContent = yearly ? 'per month, billed yearly' : 'per month'; });
    })
  );
  const planSel = $('#signupPlan'), osSel = $('#os');
  $$('[data-plan]').forEach((a) => a.addEventListener('click', () => { if (planSel) planSel.value = a.dataset.plan; }));
  if (osSel) osSel.value = root.dataset.os;
  document.addEventListener('oschange', (e) => { if (osSel && osSel.value !== 'both') osSel.value = e.detail; });

  /* plan preview: a rule-based simulation, no model is called */
  const RULES = [
    { re: /\b(rename|sort|move|archive|organi[sz]e|folders?|files?|downloads?|desktop|scans?|zip)\b/i, app: 'Files',
      steps: ['Open the folder and list what is inside', 'Group and rename the files by the rule you gave', 'Move them into place and record each change in the undo log'] },
    { re: /\b(invoices?|spreadsheets?|excel|sheets?|csv|pdfs?|totals?|reports?|expenses?|receipts?)\b/i, app: 'Spreadsheet',
      steps: ['Open the source documents and read the figures', 'Type them into the spreadsheet row by row', 'Check the total against the sources'] },
    { re: /\b(meetings?|calendar|schedule|book|rooms?|invite|slots?|calls?|availability)\b/i, app: 'Calendar',
      steps: ['Read the calendars involved', 'Pick a slot that works for everyone', 'Create the event and hold the room'] },
    { re: /\b(e-?mail|mail|send|message|slack|reply|post|tell|notify|dm|text)\b/i, app: 'Mail or chat', approve: 2,
      steps: ['Draft the message from your instruction', 'Show you the draft', 'Send it once you approve'] },
    { re: /\b(delete|remove|trash|erase|wipe|uninstall)\b/i, app: 'Files', approve: 1,
      steps: ['List exactly what would be removed', 'Wait for you to confirm that list', 'Move the items to the bin, never a permanent delete'] },
    { re: /\b(buy|order|pay|purchase|subscribe|checkout|reserve)\b/i, app: 'Browser', approve: 2,
      steps: ['Find the item and its price', 'Fill in the form up to the payment step', 'Stop and ask before paying'] },
    { re: /\b(settings?|wi-?fi|volume|display|brightness|dark mode|bluetooth|printer|resolution)\b/i, app: 'Settings',
      steps: ['Open the settings panel and find the control', 'Change it', 'Read the value back to confirm'] }
  ];
  const out = $('#planOut');
  function plan(text) {
    const hits = RULES.filter((r) => r.re.test(text)).slice(0, 3);
    const steps = [{ app: 'Safety', text: 'Check that the folders and apps involved are on your allowed list' }];
    if (!hits.length) {
      steps.push({ app: 'Tandem', text: 'Ask one question first: which app, and which file or folder should it start with?', approve: true });
    } else {
      hits.forEach((h) => h.steps.forEach((s, i) => steps.push({ app: h.app, text: s, approve: h.approve === i + 1 })));
    }
    steps.push({ app: 'Summary', text: 'Show what changed and keep an undo log where the action can be reversed' });
    return steps;
  }
  function renderPlan(text) {
    if (!out) return;
    const steps = plan(text);
    out.replaceChildren();
    const h = document.createElement('h3'); h.textContent = 'Plan for this task';
    const q = document.createElement('p'); q.className = 'quote'; q.textContent = '“' + text + '”';
    const ol = document.createElement('ol');
    steps.forEach((s) => {
      const li = document.createElement('li');
      const d = document.createElement('div');
      const a = document.createElement('span'); a.className = 'app'; a.textContent = s.app;
      const t = document.createElement('span'); t.textContent = s.text;
      d.append(a, t); li.append(d);
      if (s.approve) { const p = document.createElement('span'); p.className = 'pill-ok'; p.textContent = 'Needs your OK'; li.append(p); }
      ol.append(li);
    });
    const n = document.createElement('p'); n.className = 'foot-note'; n.textContent = 'Simulated preview. This page does not call a model.';
    out.append(h, q, ol, n);
  }
  const pf = $('#planForm'), pi = $('#planInput');
  if (pf && pi) {
    pf.addEventListener('submit', (e) => { e.preventDefault(); const v = pi.value.trim(); if (v) renderPlan(v.slice(0, 200)); else pi.focus(); });
    $$('.ex', pf).forEach((b) => b.addEventListener('click', () => { pi.value = b.textContent; renderPlan(b.textContent); }));
    renderPlan(pi.value.trim());
    /* other parts of the page (hero ask bar, task library, palette) send a task here */
    document.addEventListener('tandem:plan', (e) => {
      const v = String(e.detail || '').trim().slice(0, 200);
      if (!v) return;
      pi.value = v; renderPlan(v);
      const sec = document.getElementById('plan');
      if (sec) sec.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
  }

  /* waitlist form */
  const form = $('#form');
  if (form) {
    const note = $('#note');
    const say = (t, kind) => { note.textContent = t; note.className = 'formnote' + (kind ? ' is-' + kind : ''); };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('button[type="submit"]', form);
      const email = form.elements.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say('Enter an email address like name@company.com.', 'error'); form.elements.email.focus(); return; }
      btn.disabled = true; say('Sending…');
      try {
        const r = await fetch('/api/waitlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, os: form.elements.os.value, plan: form.elements.plan.value, company: form.elements.company.value })
        });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.ok) {
          if (j.stored) { say('You are on the list. We will email you when your build is ready.', 'ok'); form.reset(); if (osSel) osSel.value = root.dataset.os; }
          else say('Thanks. Signups are not open on this site yet, so nothing was saved.', 'ok');
        } else say(j.error || 'Something went wrong. Try again in a minute.', 'error');
      } catch (err) {
        say('Could not reach the server. Check your connection and try again.', 'error');
      } finally { btn.disabled = false; }
    });
  }
})();

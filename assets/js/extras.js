/* Tandem site extras: reading bar, hero ask bar, stage comparison, task library, hours calculator,
   contact forms, copy email, and the Ctrl or Cmd + K palette. No inline handlers, no inline styles (see the CSP). */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EMAIL = 'contact@samertall.com';
  const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

  /* reading progress */
  const bar = $('#readbar span');
  if (bar) {
    let tick = false;
    const draw = () => {
      tick = false;
      const h = root.scrollHeight - innerHeight;
      bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0).toFixed(4) + ')';
    };
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(draw); } }, { passive: true });
    addEventListener('resize', draw);
    draw();
  }

  /* shortcut label */
  $$('kbd[data-mod]').forEach((k) => { k.textContent = isMac ? '⌘' : 'Ctrl'; });

  /* hero ask bar: sends the task to the plan preview, and cycles example placeholders */
  const ask = $('#askForm'), askIn = $('#askInput');
  if (ask && askIn) {
    ask.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = askIn.value.trim() || askIn.placeholder.replace(/^Ask Tandem to /, '');
      document.dispatchEvent(new CustomEvent('tandem:plan', { detail: v }));
    });
    const examples = [
      'rename the scans in Taxes 2026',
      'put this week’s invoices into a spreadsheet',
      'book a room on Friday and invite the team',
      'turn Bluetooth off and set the volume to 40%',
      'archive last week’s downloads every Monday'
    ];
    if (!reduce) {
      let i = 0;
      setInterval(() => {
        if (document.activeElement === askIn || askIn.value) return;
        i = (i + 1) % examples.length;
        askIn.placeholder = 'Ask Tandem to ' + examples[i];
      }, 3600);
    }
  }

  /* stage comparison */
  const loop = $('#loop'), run = $('#loopRun');
  const play = () => { loop.classList.remove('go'); void loop.offsetWidth; loop.classList.add('go'); };
  if (loop && run) {
    run.addEventListener('click', play);
    if ('IntersectionObserver' in window && !reduce) {
      const io = new IntersectionObserver((en) => { if (en[0].isIntersecting) { play(); io.disconnect(); } }, { threshold: 0.45 });
      io.observe(loop);
    }
  }

  /* task library */
  const TASKS = [
    ['Files', 'Rename the 140 scans in Taxes 2026 by date and vendor', ['Files']],
    ['Files', 'Sort my Downloads folder by file type', ['Files']],
    ['Files', 'Delete the old installers in Downloads', ['Files'], true],
    ['Files', 'Archive last quarter’s project folders into one zip', ['Files']],
    ['Finance', 'Put this week’s invoices into Invoices.xlsx and total them', ['Mail', 'Spreadsheet']],
    ['Finance', 'Match invoices to purchase orders and flag the ones that differ', ['PDF reader', 'Spreadsheet']],
    ['Finance', 'Turn the week’s receipts into an expense sheet', ['Files', 'Spreadsheet']],
    ['Finance', 'Export the month-end report from the accounting app as CSV', ['Accounting']],
    ['Calendar and mail', 'Find 30 minutes with Rana and Amir before Friday', ['Calendar']],
    ['Calendar and mail', 'Book a room for Friday at 10 and invite the team', ['Calendar']],
    ['Calendar and mail', 'Send the Monday update to the team channel', ['Chat'], true],
    ['Calendar and mail', 'Collect feedback emails into one checklist', ['Mail', 'Documents']],
    ['Creative', 'Export every artboard at 1x and 2x into dated folders', ['Design tool', 'Files']],
    ['Creative', 'Rename deliverables to the client’s naming rule', ['Files']],
    ['Creative', 'Upload the final files to the client’s shared drive and send the link', ['Browser', 'Mail'], true],
    ['IT and settings', 'Turn on dark mode and set the volume to 40%', ['Settings']],
    ['IT and settings', 'Connect this laptop to the office Wi-Fi and printer', ['Settings']],
    ['IT and settings', 'Install the approved apps from the company list', ['Installer']],
    ['IT and settings', 'Collect system details into one text file for the ticket', ['Terminal', 'Files']],
    ['Schools and training', 'Copy this term’s class lists into each teacher’s folder', ['Spreadsheet', 'Files']],
    ['Schools and training', 'File scanned worksheets by year group and subject', ['Files']],
    ['Schools and training', 'Send the weekly parent update from the notes sheet', ['Mail'], true],
    ['Sales and support', 'Log yesterday’s calls from the notes file into the CRM', ['CRM']],
    ['Sales and support', 'Export open tickets older than a week into one sheet', ['Ticketing', 'Spreadsheet']],
    ['Sales and support', 'Order more printer paper from the usual supplier', ['Browser'], true]
  ].map(([cat, text, apps, ok]) => ({ cat, text, apps, ok: !!ok }));

  const grid = $('#libGrid'), chipBox = $('#libChips'), search = $('#libSearch'), count = $('#libCount');
  if (grid && chipBox && search) {
    const cats = ['All', ...new Set(TASKS.map((t) => t.cat))];
    let cat = 'All';
    const mk = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt) n.textContent = txt; return n; };
    cats.forEach((c) => {
      const b = mk('button', 'chip', c);
      b.type = 'button'; b.setAttribute('aria-pressed', String(c === 'All')); b.dataset.cat = c;
      b.addEventListener('click', () => { cat = c; $$('.chip', chipBox).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw(); });
      chipBox.append(b);
    });
    function draw() {
      const q = search.value.trim().toLowerCase();
      const list = TASKS.filter((t) => (cat === 'All' || t.cat === cat) &&
        (!q || (t.text + ' ' + t.cat + ' ' + t.apps.join(' ')).toLowerCase().includes(q)));
      grid.replaceChildren();
      list.forEach((t) => {
        const card = mk('article', 'libcard');
        const top = mk('div'); top.append(mk('span', 'cat', t.cat));
        const p = mk('p', '', '“' + t.text + '”');
        const meta = mk('div', 'meta');
        const left = mk('div', 'tags');
        left.append(mk('span', 'apps', t.apps.join(' · ')));
        if (t.ok) left.append(mk('span', 'asks', 'Asks first'));
        const go = mk('button', 'go', 'Preview the plan');
        go.type = 'button';
        go.addEventListener('click', () => document.dispatchEvent(new CustomEvent('tandem:plan', { detail: t.text })));
        meta.append(left, go);
        card.append(top, p, meta);
        grid.append(card);
      });
      if (!list.length) grid.append(mk('p', 'empty', 'No tasks match. Try another word, or describe your own in the plan preview below.'));
      count.textContent = list.length + ' of ' + TASKS.length + ' tasks';
    }
    search.addEventListener('input', draw);
    draw();
  }

  /* hours calculator: plain arithmetic on the visitor's own numbers */
  const calc = $('#calc');
  if (calc) {
    const g = (id) => Number($('#' + id).value);
    const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');
    const update = () => {
      const tasks = g('c-tasks'), min = g('c-min'), share = g('c-share'), rate = g('c-rate');
      $('#o-tasks').textContent = tasks;
      $('#o-min').textContent = min;
      $('#o-share').textContent = share + '%';
      $('#o-rate').textContent = usd(rate);
      const weekly = tasks * min * (share / 100) / 60;
      const yearly = weekly * 48;
      $('#r-hours').textContent = Math.round(yearly).toLocaleString('en-US');
      $('#r-value').textContent = usd(yearly * rate);
      $('#r-note').textContent = weekly.toFixed(1) + ' hours a week. Pro is $240 a year billed monthly, so compare that with the line above.';
    };
    calc.addEventListener('input', update);
    calc.addEventListener('submit', (e) => e.preventDefault());
    update();
  }

  /* contact, partner and investor forms: one endpoint, one inbox */
  const RX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  $$('form[data-contact]').forEach((form) => {
    const note = $('.formnote', form), btn = $('button[type="submit"]', form);
    const say = (t, kind) => { note.replaceChildren(document.createTextNode(t)); note.className = 'formnote' + (kind ? ' is-' + kind : ''); };
    const mailto = (data) => {
      const body = [data.message, '', data.name + (data.org ? ' (' + data.org + ')' : '')].join('\n').slice(0, 1500);
      return 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Tandem: ' + (data.kind || 'message')) + '&body=' + encodeURIComponent(body);
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = { kind: form.dataset.kind };
      $$('input,select,textarea', form).forEach((el) => { if (el.name) data[el.name] = el.value.trim(); });
      if (!data.name || data.name.length < 2) { say('Enter your name.', 'error'); form.elements.name.focus(); return; }
      if (!RX.test(data.email || '')) { say('Enter an email address like name@company.com.', 'error'); form.elements.email.focus(); return; }
      if (form.dataset.kind === 'partner' && !data.org) { say('Enter your company or organisation.', 'error'); form.elements.org.focus(); return; }
      if (!data.message || data.message.length < 10) { say('Write a few words about what you need.', 'error'); form.elements.message.focus(); return; }
      btn.disabled = true; say('Sending…');
      try {
        const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.ok && j.delivered) {
          say('Thank you. Your message is on its way to ' + EMAIL + '.', 'ok');
          form.reset();
        } else if (r.ok && j.ok) {
          note.replaceChildren(document.createTextNode('This form is not connected to email yet, so nothing was sent. '));
          const a = document.createElement('a'); a.href = mailto(data); a.textContent = 'Send it from your mail app instead';
          note.append(a, document.createTextNode('.'));
          note.className = 'formnote is-error';
        } else {
          note.replaceChildren(document.createTextNode((j.error || 'Something went wrong.') + ' '));
          const a = document.createElement('a'); a.href = mailto(data); a.textContent = 'Email us directly';
          note.append(a, document.createTextNode('.'));
          note.className = 'formnote is-error';
        }
      } catch (err) {
        say('Could not reach the server. Check your connection, or email ' + EMAIL + '.', 'error');
      } finally { btn.disabled = false; }
    });
  });

  /* copy email */
  const copy = $('#copyMail');
  if (copy) {
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(EMAIL); copy.textContent = 'Copied'; }
      catch (e) { const r = document.createRange(); r.selectNodeContents($('#mailAddr')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); copy.textContent = 'Press copy'; }
      setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
    });
  }

  /* command palette */
  const dlg = $('#palette'), pin = $('#palInput'), list = $('#palList');
  if (dlg && pin && list && typeof dlg.showModal === 'function') {
    const go = (hash) => () => { const el = $(hash); if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); };
    const ITEMS = [
      ['Watch the demo', 'Section', go('#demo')],
      ['Task library', 'Section', go('#library')],
      ['Solutions by role', 'Section', go('#who')],
      ['Hours calculator', 'Section', go('#calculator')],
      ['Preview a plan', 'Section', go('#plan')],
      ['How it works', 'Section', go('#reach')],
      ['Security and limits', 'Section', go('#control')],
      ['Roadmap', 'Section', go('#roadmap')],
      ['Pricing', 'Section', go('#pricing')],
      ['Partner with us', 'Section', go('#partners')],
      ['Investors and funding', 'Section', go('#investors')],
      ['Questions people ask', 'Section', go('#faq')],
      ['Join the waitlist', 'Action', go('#get')],
      ['Contact us', 'Action', go('#contact')],
      ['Switch theme', 'Action', () => { const b = $('[data-theme-toggle]'); if (b) b.click(); }],
      ['Show the Windows desktop', 'Action', () => { const b = $('button[data-os="win"]'); if (b) b.click(); go('#demo')(); }],
      ['Show the macOS desktop', 'Action', () => { const b = $('button[data-os="mac"]'); if (b) b.click(); go('#demo')(); }],
      ['Copy ' + EMAIL, 'Action', () => { navigator.clipboard && navigator.clipboard.writeText(EMAIL).catch(() => {}); }],
      ['Open the GitHub repository', 'Link', () => { window.open('https://github.com/samertall/tandem-agent', '_blank', 'noopener'); }]
    ];
    let shown = [], sel = 0;
    const render = () => {
      const q = pin.value.trim().toLowerCase();
      shown = ITEMS.filter((i) => !q || (i[0] + ' ' + i[1]).toLowerCase().includes(q));
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      list.replaceChildren();
      if (!shown.length) { const li = document.createElement('li'); li.className = 'none'; li.textContent = 'Nothing matches that.'; list.append(li); return; }
      shown.forEach((it, i) => {
        const li = document.createElement('li');
        li.id = 'pal-' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(i === sel));
        const t = document.createElement('span'); t.textContent = it[0];
        const k = document.createElement('small'); k.textContent = it[1];
        li.append(t, k);
        li.addEventListener('click', () => choose(i));
        li.addEventListener('mousemove', () => { if (sel !== i) { sel = i; mark(); } });
        list.append(li);
      });
      pin.setAttribute('aria-activedescendant', 'pal-' + sel);
    };
    const mark = () => {
      $$('li', list).forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
      pin.setAttribute('aria-activedescendant', 'pal-' + sel);
      const cur = $('#pal-' + sel, list); if (cur) cur.scrollIntoView({ block: 'nearest' });
    };
    const open = () => { if (dlg.open) return; pin.value = ''; sel = 0; render(); dlg.showModal(); pin.focus(); };
    const choose = (i) => { const it = shown[i]; if (!it) return; dlg.close(); setTimeout(it[2], 60); };
    $$('[data-palette-open]').forEach((b) => b.addEventListener('click', open));
    addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dlg.open ? dlg.close() : open(); }
    });
    pin.addEventListener('input', () => { sel = 0; render(); });
    pin.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(sel); }
    });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  } else {
    $$('[data-palette-open]').forEach((b) => { b.hidden = true; });
  }
})();

/* Tandem demo: a scripted desktop simulation. No model is called and nothing leaves the page. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const desk = $('#desk');
  if (!desk) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = $('#appBody'), cur = $('#cursor'), logEl = $('#log'), statusEl = $('#status'), prog = $('#prog');
  const undoBtn = $('#undo'), pauseBtn = $('#pause'), speedBtn = $('#speed'), stopBtn = $('#stop'), replayBtn = $('#replay');
  let os = root.dataset.os === 'win' ? 'win' : 'mac';
  let current = 'files', token = 0, running = false, t0 = 0, started = false;
  let last = { x: 0, y: 0 }, paused = false, speed = 1, lines = 0, undoFn = null;
  const waiters = [];
  const perms = { downloads: true, documents: true, settings: true, send: true };
  const TOTAL = { files: 6, mail: 6, cal: 6, settings: 4 };
  const CANCEL = {};
  const money = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  /* ---------- scenes ---------- */
  const INV = [
    { from: 'Northwind Supply', subj: 'Invoice #20418', file: 'Northwind-20418.pdf', vendor: 'Northwind Supply', amt: 1240.0 },
    { from: 'Brightline Print', subj: 'Invoice #7731', file: 'Brightline-7731.pdf', vendor: 'Brightline Print', amt: 860.5 },
    { from: 'Okafor Studio', subj: 'Invoice #0092', file: 'Okafor-0092.pdf', vendor: 'Okafor Studio', amt: 2115.25 }
  ];
  const SCENES = {
    files: {
      title: () => 'Downloads', app: () => 'Files',
      html: () => {
        const a = os === 'mac' ? ['Installer-1.84.2.dmg', 'node-v22.pkg'] : ['Setup-1.84.2.exe', 'node-v22.msi'];
        const rows = [['Lease_renewal.pdf', 'doc', '1.2 MB'], ['IMG_4021.heic', 'img', '3.1 MB'], [a[0], 'app', '94 MB'], ['Q4-budget.xlsx', 'doc', '88 KB'], ['Screenshot 2026-12-09.png', 'img', '640 KB'], [a[1], 'app', '41 MB'], ['Meeting notes.docx', 'doc', '41 KB'], ['logo-final-v3.png', 'img', '212 KB']];
        const dest = [['img', 'Images'], ['doc', 'Documents'], ['app', 'Installers']];
        return `<div class="fx"><ul class="files">${rows.map((r) => `<li data-t="${r[1]}"><span class="ico ${r[1]}"></span><b>${r[0]}</b><em>${r[2]}</em></li>`).join('')}</ul>
          <div class="dest">${dest.map((d) => `<div class="folder" data-f="${d[0]}"><span class="fi"></span><b>${d[1]}</b><em>0</em></div>`).join('')}</div>
          <p class="empty" hidden>Downloads is empty. Everything is in its folder.</p></div>`;
      }
    },
    mail: {
      title: () => 'Mail and Invoices.xlsx', app: () => 'Mail',
      html: () => `<div class="mw"><ul class="mail">${INV.map((i) => `<li><b>${i.from}</b><span>${i.subj}</span><em>${i.file}</em></li>`).join('')}</ul>
        <div class="sheetw"><p class="fname">Documents / Invoices.xlsx</p>
        <table class="sheet"><thead><tr><th>Vendor</th><th class="n">Amount</th></tr></thead>
        <tbody>${INV.map(() => '<tr><td></td><td class="n"></td></tr>').join('')}</tbody>
        <tfoot><tr><td>Total</td><td class="n"></td></tr></tfoot></table></div></div>`
    },
    cal: {
      title: () => 'Calendar and chat', app: () => 'Calendar',
      html: () => `<div class="cw"><div class="day">
          <div class="h r1">1 PM</div><div class="s r1"></div>
          <div class="h r2">2 PM</div><div class="s r2"></div>
          <div class="h r3">3 PM</div><div class="s r3"></div>
          <div class="h r4">4 PM</div><div class="s r4"></div>
          <div class="h r5">5 PM</div><div class="s r5"></div>
          <div class="ev r1">Standup</div>
          <div class="ev r2">Budget review</div>
          <div class="ev new r3">Design sync · Room 4B</div>
          <div class="ev r4">Client call</div>
        </div>
        <div class="side2">
          <ul class="rooms"><li data-r="2a">Room 2A <span>busy</span></li><li class="free" data-r="4b">Room 4B <span>free</span></li><li data-r="5c">Room 5C <span>busy</span></li></ul>
          <div class="chat"><h4># design</h4><div class="msgs"><div class="msg">Rana: can we move design sync to this afternoon?</div></div>
          <div class="compose"><div class="in"></div><span class="send">Send</span></div></div>
        </div></div>`
    },
    settings: {
      title: () => (os === 'mac' ? 'Control Center' : 'Quick Settings'), app: () => (os === 'mac' ? 'Control Center' : 'Settings'),
      html: () => `<div class="qs"><div class="tiles">
          <div class="tile on" data-q="wifi"><i></i><b>Wi-Fi</b><span>Connected</span></div>
          <div class="tile on" data-q="bt"><i></i><b>Bluetooth</b><span>On</span></div>
          <div class="tile" data-q="x"><i></i><b>${os === 'mac' ? 'Focus' : 'Airplane mode'}</b><span>Off</span></div>
        </div>
        <div class="sl" data-s="vol" data-v="70"><span>Volume</span><div class="track"><i class="fill"></i><b class="knob"></b></div><em>70%</em></div>
        <div class="sl" data-s="bri" data-v="80"><span>Brightness</span><div class="track"><i class="fill"></i><b class="knob"></b></div><em>80%</em></div></div>`
    }
  };

  function setSlider(sl, v) {
    $('.fill', sl).style.width = v + '%';
    $('.knob', sl).style.left = v + '%';
    $('em', sl).textContent = v + '%';
  }
  function setStatus(kind, text) { statusEl.className = 'chip' + (kind ? ' is-' + kind : ''); statusEl.textContent = text; }
  function flush() { while (waiters.length) waiters.shift()(); }
  function setScene(name) {
    const s = SCENES[name];
    body.innerHTML = s.html();
    $$('.sl', body).forEach((sl) => setSlider(sl, +sl.dataset.v));
    $('#winTitle').textContent = s.title();
    $('#appName').textContent = s.app();
    $('#approval').innerHTML = '';
    $$('.task').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.task === name)));
    paused = false; flush(); pauseBtn.textContent = 'Pause'; pauseBtn.setAttribute('aria-pressed', 'false');
    undoFn = null; undoBtn.hidden = true; lines = 0; prog.style.width = '0';
  }
  function say(text, warn) {
    const prev = logEl.lastElementChild;
    if (prev && !prev.classList.contains('warn')) prev.classList.add('done');
    const li = document.createElement('li');
    if (warn) li.className = 'warn';
    const t = document.createElement('span'); t.className = 't'; t.textContent = ((performance.now() - t0) / 1000).toFixed(1) + 's';
    const m = document.createElement('span'); m.className = 'm'; m.textContent = text;
    li.append(t, m); logEl.appendChild(li); logEl.scrollTop = logEl.scrollHeight;
    lines += 1; prog.style.width = Math.min(100, (lines / TOTAL[current]) * 100) + '%';
  }
  function setRunning(v) { running = v; pauseBtn.disabled = !v; stopBtn.disabled = !v; }
  function finish(kind) {
    setRunning(false);
    const lastLi = logEl.lastElementChild;
    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    if (kind === 'blocked') { setStatus('warn', 'Blocked by your settings'); if (lastLi) lastLi.classList.add('warn'); }
    else if (kind === 'declined') { setStatus('warn', 'You declined'); if (lastLi) lastLi.classList.add('warn'); }
    else { if (lastLi) lastLi.classList.add('done'); setStatus('ok', 'Done in ' + secs + 's'); prog.style.width = '100%'; }
    undoBtn.hidden = !undoFn;
  }

  /* ---------- the agent ---------- */
  function ctx(id) {
    const alive = () => id === token;
    const guard = () => { if (!alive()) throw CANCEL; };
    const sleep = async (ms) => {
      if (!reduced && ms) await new Promise((r) => setTimeout(r, ms / speed));
      while (paused) await new Promise((r) => waiters.push(r));
      guard();
    };
    const c = { alive, sleep, say };
    c.moveToPoint = async (x, y, ms = 430) => {
      const d = desk.getBoundingClientRect();
      last = { x, y };
      cur.classList.toggle('flip', x > d.width - 100);
      cur.style.transitionDuration = reduced ? '0ms' : ms / speed + 'ms';
      cur.style.transform = `translate(${x}px,${y}px)`;
      await sleep(ms);
    };
    c.moveTo = async (el, ox = 0.5, oy = 0.5, ms = 430) => {
      const d = desk.getBoundingClientRect(), r = el.getBoundingClientRect();
      await c.moveToPoint(r.left - d.left + r.width * ox, r.top - d.top + r.height * oy, ms);
    };
    c.click = async () => {
      cur.classList.add('press');
      if (!reduced) {
        const rp = document.createElement('span');
        rp.className = 'ripple'; rp.style.left = last.x + 'px'; rp.style.top = last.y + 'px';
        desk.appendChild(rp); setTimeout(() => rp.remove(), 600);
      }
      await sleep(110); cur.classList.remove('press');
    };
    c.type = async (el, text) => {
      el.classList.add('typing');
      if (reduced) el.textContent = text;
      else for (const ch of text) { el.textContent += ch; await sleep(19); }
      await sleep(90); el.classList.remove('typing');
    };
    return c;
  }

  async function ask(c, msg) {
    const box = $('#approval'); setStatus('wait', 'Waiting for you');
    box.innerHTML = '<div class="ask" role="alertdialog" aria-label="Approval needed"><p><b>Ask first.</b> Tandem wants to send this to #design:</p><blockquote></blockquote><div class="row"><button class="sm pri" type="button" data-a="y">Approve</button><button class="sm" type="button" data-a="n">Don’t send</button><span class="auto"></span></div></div>';
    $('blockquote', box).textContent = msg;
    const res = await new Promise((r) => {
      const t = setTimeout(() => {
        if (!c.alive()) return r('x');
        const a = $('.auto', box); if (a) a.textContent = 'Auto-approved for the demo';
        r('auto');
      }, reduced ? 0 : 4500);
      box.onclick = (e) => { const b = e.target.closest('button'); if (b) { clearTimeout(t); r(b.dataset.a); } };
    });
    await c.sleep(res === 'auto' && !reduced ? 700 : 0);
    box.innerHTML = ''; setStatus('run', 'Running');
    return res !== 'n';
  }

  const SCRIPTS = {
    async files(c) {
      c.say('Opening Downloads. 8 items.');
      if (!perms.downloads) { c.say('Downloads is off your allowed list. Nothing was opened or moved.', true); return 'blocked'; }
      await c.sleep(500);
      c.say('Grouping by type: 3 images, 3 documents, 2 installers.');
      undoFn = () => { $$('.files li').forEach((li) => li.classList.remove('gone', 'sel')); $$('.folder em').forEach((e) => { e.textContent = '0'; }); $('.empty').hidden = true; };
      const names = { img: 'Images', doc: 'Documents', app: 'Installers' }, total = { img: 3, doc: 3, app: 2 }, n = { img: 0, doc: 0, app: 0 };
      for (const li of $$('.files li')) {
        const t = li.dataset.t;
        await c.moveTo(li, 0.3, 0.5); await c.click(); li.classList.add('sel');
        const f = $(`.folder[data-f="${t}"]`);
        await c.moveTo(f, 0.5, 0.5, 400);
        li.classList.add('gone');
        $('em', f).textContent = ++n[t];
        f.classList.add('pop'); setTimeout(() => f.classList.remove('pop'), 300);
        if (n[t] === total[t]) c.say(`Moved ${n[t]} to ${names[t]}.`);
        await c.sleep(90);
      }
      $('.empty').hidden = false;
      c.say('Done. 8 files moved, none deleted.');
    },
    async mail(c) {
      c.say('Saving results to Documents / Invoices.xlsx.');
      if (!perms.documents) { c.say('Documents is off your allowed list. Invoices.xlsx was not opened.', true); return 'blocked'; }
      await c.sleep(500);
      c.say('Opening 3 invoice emails in Mail.');
      const mails = $$('.mail li'), rows = $$('.sheet tbody tr');
      undoFn = () => { $$('.sheet td').forEach((td) => { td.textContent = ''; }); mails.forEach((m) => m.classList.remove('sel')); };
      for (let i = 0; i < INV.length; i++) {
        const m = mails[i], cells = $$('td', rows[i]);
        await c.moveTo(m, 0.4, 0.5); await c.click();
        mails.forEach((x) => x.classList.remove('sel')); m.classList.add('sel');
        c.say(`Read ${INV[i].file}: ${money(INV[i].amt)}.`);
        await c.moveTo(cells[0]); await c.click(); await c.type(cells[0], INV[i].vendor);
        await c.moveTo(cells[1]); await c.click(); await c.type(cells[1], money(INV[i].amt));
      }
      const sum = INV.reduce((a, i) => a + i.amt, 0), tot = $('.sheet tfoot td.n');
      await c.moveTo(tot); await c.click(); await c.type(tot, money(sum));
      c.say(`Total ${money(sum)}. It matches the three PDFs.`);
    },
    async cal(c) {
      c.say('Reading calendars for you, Rana and Amir. Everyone is free at 3:00.');
      await c.sleep(600);
      const room = $('.rooms li[data-r="4b"]'), ev = $('.ev.new');
      undoFn = () => { room.classList.remove('pick'); ev.classList.remove('show'); };
      await c.moveTo(room); await c.click(); room.classList.add('pick');
      c.say('Room 4B is free from 3:00 to 3:30. Holding it.');
      await c.moveTo(ev, 0.5, 0.5); await c.click(); ev.classList.add('show');
      c.say('Added “Design sync” at 3:00 with Rana and Amir.');
      const msg = 'Design sync is at 3:00 in Room 4B. Invites are out.';
      if (perms.send) {
        c.say('Posting to #design needs your approval.');
        const ok = await ask(c, msg);
        if (!ok) { c.say('You declined. Nothing was sent.', true); return 'declined'; }
        c.say('Approved.');
      } else c.say('Sending is set to run without asking.');
      const inp = $('.compose .in');
      await c.moveTo(inp); await c.click(); await c.type(inp, msg);
      const btn = $('.send'); await c.moveTo(btn); await c.click();
      const b = document.createElement('div'); b.className = 'msg me'; b.textContent = msg; $('.msgs').appendChild(b); inp.textContent = '';
      c.say('Sent to #design.');
    },
    async settings(c) {
      c.say(os === 'mac' ? 'Opening Control Center.' : 'Opening Quick Settings.');
      if (!perms.settings) { c.say('Changing system settings is off. Nothing was changed.', true); return 'blocked'; }
      await c.sleep(450);
      const bt = $('.tile[data-q="bt"]'), vol = $('.sl[data-s="vol"]');
      undoFn = () => { bt.classList.add('on'); $('span', bt).textContent = 'On'; setSlider(vol, 70); };
      await c.moveTo(bt); await c.click();
      bt.classList.remove('on'); $('span', bt).textContent = 'Off';
      c.say('Bluetooth is off.');
      const d = desk.getBoundingClientRect(), r = $('.track', vol).getBoundingClientRect();
      const y = r.top - d.top + r.height / 2, x = (p) => r.left - d.left + r.width * p;
      await c.moveToPoint(x(0.7), y, 400); await c.click();
      setSlider(vol, 40);
      await c.moveToPoint(x(0.4), y, 420);
      c.say('Volume is 40%.');
      await c.sleep(300);
      c.say('Done. 2 settings changed.');
    }
  };

  async function run(name) {
    token += 1; const id = token;
    current = name; t0 = performance.now(); started = true;
    setScene(name); logEl.innerHTML = ''; setRunning(true); setStatus('run', 'Running');
    const c = ctx(id);
    try {
      await c.sleep(450);
      const r = await SCRIPTS[name](c);
      if (id === token) finish(r);
    } catch (e) { if (e !== CANCEL) console.error(e); }
  }

  /* ---------- controls ---------- */
  $$('.task').forEach((b) => b.addEventListener('click', () => run(b.dataset.task)));
  replayBtn.addEventListener('click', () => run(current));
  pauseBtn.addEventListener('click', () => {
    if (!running) return;
    paused = !paused;
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    pauseBtn.setAttribute('aria-pressed', String(paused));
    if (paused) setStatus('wait', 'Paused'); else { setStatus('run', 'Running'); flush(); }
  });
  speedBtn.addEventListener('click', () => {
    const steps = [1, 1.5, 2];
    speed = steps[(steps.indexOf(speed) + 1) % steps.length];
    speedBtn.textContent = speed + '×';
  });
  stopBtn.addEventListener('click', () => {
    if (!running) return;
    token += 1; setRunning(false); paused = false; flush();
    pauseBtn.textContent = 'Pause'; pauseBtn.setAttribute('aria-pressed', 'false');
    $('#approval').innerHTML = '';
    const prev = logEl.lastElementChild; if (prev) prev.classList.add('done');
    say('You took over. Tandem stopped.', true);
    setStatus('warn', 'Stopped by you');
    undoBtn.hidden = !undoFn;
  });
  undoBtn.addEventListener('click', () => {
    if (!undoFn || running) return;
    undoFn(); undoFn = null; undoBtn.hidden = true;
    const msgs = {
      files: 'Undone. 8 files are back in Downloads.',
      mail: 'Undone. Invoices.xlsx is empty again.',
      cal: 'Removed the 3:00 event and released Room 4B. The chat message cannot be unsent.',
      settings: 'Undone. Bluetooth is on and the volume is back to 70%.'
    };
    say(msgs[current]); logEl.lastElementChild.classList.add('done');
    setStatus('', 'Undone'); prog.style.width = '0';
  });

  function setOS(v) {
    os = v; desk.dataset.os = v; root.dataset.os = v;
    $$('.seg button[data-os]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.os === v)));
    document.dispatchEvent(new CustomEvent('oschange', { detail: v }));
  }
  $$('.seg button[data-os]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.os === os) return; setOS(b.dataset.os); run(current); }));

  function sum() {
    const n = (perms.downloads ? 1 : 0) + (perms.documents ? 1 : 0);
    $('#sum').textContent = `Tandem may open ${n} of 2 folders, ${perms.settings ? 'may' : 'may not'} change settings, and ${perms.send ? 'asks before sending.' : 'sends without asking.'}`;
  }
  [['p-downloads', 'downloads'], ['p-documents', 'documents'], ['p-settings', 'settings'], ['p-send', 'send']].forEach(([id, k]) => {
    $('#' + id).addEventListener('change', (e) => { perms[k] = e.target.checked; sum(); });
  });

  /* ---------- start ---------- */
  setOS(os); sum(); setScene('files'); setRunning(false); setStatus('', 'Ready');
  say('Pick a task, or press Replay.');
  if (reduced) run('files');
  else {
    const go = () => { if (!started) run('files'); };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); go(); } }, { threshold: 0.3 });
      io.observe(desk);
    }
    setTimeout(go, 4000);
  }
})();

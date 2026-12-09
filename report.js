'use strict';
/* «Повідомити про помилку»: збирає лише технічні дані (без посилань, назв плиток, імені, паролів),
   показує їх користувачеві для перевірки й відкриває обране місце відправки.
   Завантажується ліниво — лише після натискання кнопки, тож на швидкість нової вкладки не впливає.
   Куди надсилати:
     mail — адреса Gmail для кнопки «Gmail» (порожньо — користувач впише адресу сам);
     hook — адреса веб-застосунку Google Apps Script (report-relay.gs), що пересилає звіт на вашу пошту без вводу пошти користувачем;
     key  — той самий секретний ключ, що вписано в report-relay.gs. Поки hook порожній, кнопка «Надіслати розробнику» схована. */
const REPORT_CFG = { mail: 'devsupportproject@gmail.com', hook: 'https://script.google.com/macros/s/AKfycbwToClaTVaJQntzC9eRjOaqUsJf4EjWuw7yzj37MwwEVZ_-fhKp8WJ2ryRpY6_VRnup4g/exec', key: 'Z-[fdf.giyudsyfRj;ybqltym' };

const rpClean = s => String(s == null ? '' : s)
  .replace(/chrome-extension:\/\/[a-p]{32}\/?/g, '')                       // ідентифікатор розширення
  .replace(/\b(?:https?|ftp|file|blob|data):[^\s)'"]+/gi, '<url>')         // будь-які адреси
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<email>')                         // пошта
  .replace(/\b(?:[a-z0-9-]+\.)+(?:com|net|org|ua|ru|io|app|dev|info|me|co|tv|xyz|eu|de|fr|it|es|jp|nl)\b/gi, '<host>')
  .replace(/[A-Za-z]:\\[^\s)]*/g, '<path>').replace(/\/(?:home|Users)\/[^\s)]*/g, '<path>')   // шляхи з іменем користувача
  .slice(0, 300);

const RP_SECRET = new Set(['un', 'sv', 'bi']);                              // ім'я та подібне — навіть значення не беремо
async function rpCollect() {
  const def = DEF().s, s = D.s || {}, out = [];
  const tiles = (function w(ts) { let n = 0, f = 0; (ts || []).forEach(t => { if (t.t) { f++; const r = w(t.t); n += r[0]; f += r[1]; } else n++; }); return [n, f]; })(D.p.flatMap(p => p.t));
  const ch = [];
  for (const k of Object.keys(def)) {
    if (RP_SECRET.has(k) || JSON.stringify(s[k]) === JSON.stringify(def[k])) continue;
    const v = s[k];
    if (typeof v === 'boolean' || typeof v === 'number') ch.push(k + '=' + v);
    else if (typeof v === 'string' && /^[\w.-]{1,14}$/.test(v)) ch.push(k + '=' + v);
    else ch.push(k + '=*');                                                  // масиви/кольори/тексти: лише факт зміни
  }
  const ua = navigator.userAgent, cr = (/Chrom(?:e|ium)\/([\d.]+)/.exec(ua) || [])[1] || '?', brand = (navigator.userAgentData && navigator.userAgentData.brands || []).map(b => b.brand).filter(b => !/Not.A|Chromium/i.test(b))[0] || (/Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : 'Chrome');
  let use = '?'; try { const e = await navigator.storage.estimate(); use = (e.usage / 1048576).toFixed(1) + ' MB'; } catch { }
  let upd = ''; try { const r = await chrome.storage.local.get('updv'); upd = r.updv || ''; } catch { }
  const lp = {}; if (typeof PLS !== 'undefined' && PLS.t) Object.values(PLS.r || {}).forEach(x => { lp[x.s] = (lp[x.s] || 0) + 1; });
  const err = (() => { try { return JSON.parse(localStorage.getItem('sderr') || '[]'); } catch { return []; } })().map(rpClean);
  out.push('version: ' + chrome.runtime.getManifest().version + (upd && upd !== chrome.runtime.getManifest().version ? ' (latest known ' + upd + ')' : ''),
    'browser: ' + brand + ' ' + cr,
    'os: ' + ((navigator.userAgentData && navigator.userAgentData.platform) || (/Windows|Mac|Linux|Android|CrOS/.exec(ua) || ['?'])[0]),
    'lang: ui=' + LANG + ' browser=' + (navigator.language || '?'),
    'screen: ' + screen.width + 'x' + screen.height + ' @' + devicePixelRatio + ', window ' + innerWidth + 'x' + innerHeight,
    'data: pages=' + D.p.length + ' tiles=' + tiles[0] + ' folders=' + tiles[1] + ' storage=' + use,
    'pulse: ' + (Object.keys(lp).length ? Object.entries(lp).map(([k, v]) => k + ':' + v).join(' ') : 'not scanned'),
    'changed settings: ' + (ch.join(' ') || 'none'),
    'errors: ' + (err.length ? '\n  ' + err.join('\n  ') : 'none'));
  return out.join('\n');
}

const rpEnc = encodeURIComponent;
const rpUrl = {
  gm: (ti, bo) => 'https://mail.google.com/mail/?view=cm&fs=1&to=' + rpEnc(REPORT_CFG.mail) + '&su=' + rpEnc(ti) + '&body=' + rpEnc(bo)
};
const RP_LIM = { gm: 1800 };   // безпечні довжини адреси/тексту для кожного сервісу

async function rpSend(kind) {
  const sum = $('#rp-s').value.trim(), what = $('#rp-d').value.trim(), tech = $('#rp-i').value.trim();
  if (!sum) { $('#rp-s').focus(); return; }
  const ti = '[v' + chrome.runtime.getManifest().version + '] ' + sum, full = (what ? what + '\n\n' : '') + '---\n' + tech;
  try { localStorage.setItem('sdrp', kind); } catch { }
  const note = $('#rp-n');
  if (kind === 'hook') return rpHook(ti, full, note);
  // у буфер кладемо повний звіт: якщо сервіс обрізав текст або не підставив його, достатньо вставити
  let copied = false; try { await navigator.clipboard.writeText(ti + '\n\n' + full); copied = true; } catch { }
  if (kind === 'copy') { note.textContent = copied ? L('bug_copied') : ''; return; }
  const cut = (x, n) => x.length > n ? x.slice(0, n) + '\n…' : x;
  window.open(rpUrl[kind](ti, cut(full, RP_LIM[kind])), '_blank', 'noopener');
  note.textContent = full.length > RP_LIM[kind] ? L('bug_paste') : '';
}

/* Пряма відправка: POST на Google Apps Script (text/plain — без preflight), не частіше разу на хвилину */
async function rpHook(ti, full, note) {
  let t = 0; try { t = +localStorage.getItem('sdrpt') || 0; } catch { }
  if (Date.now() - t < 60000) { note.textContent = L('bug_wait'); return; }
  const btn = $('#rp [data-send=hook]'), ac = new AbortController(), to = setTimeout(() => ac.abort(), 20000);
  btn.disabled = true; note.textContent = '…';
  try {
    const r = await fetch(REPORT_CFG.hook, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ k: REPORT_CFG.key, t: ti.slice(0, 150), b: full.slice(0, 7000), v: chrome.runtime.getManifest().version }), signal: ac.signal });
    const j = await r.json();
    if (!j.ok) throw new Error(j.e || 'fail');
    try { localStorage.setItem('sdrpt', Date.now()); } catch { }
    note.textContent = '';
    $('#rp-s').value = $('#rp-d').value = '';
    $('#rp').close(); mx(L('bug_sent'), { info: 1 });   // вікно звіту закривається, з'являється подяка
  } catch (e) { note.textContent = L('bug_err'); }
  clearTimeout(to); btn.disabled = false;
}

async function rpOpen() {
  const d = $('#rp'); $('#rp-n').textContent = '';
  $('#rp-i').value = '…'; d.showModal(); $('#rp-s').focus();
  $('#rp [data-send=hook]').hidden = !REPORT_CFG.hook;
  $('#rp-i').value = await rpCollect();
  let last = REPORT_CFG.hook ? 'hook' : 'gm'; try { last = localStorage.getItem('sdrp') || last; } catch { }
  d.querySelectorAll('[data-send]').forEach(b => b.classList.toggle('last', b.dataset.send === last));
}
if (!$('#rp').dataset.on) {
  const d = $('#rp'); d.dataset.on = 1;
  $('#rp-x').onclick = () => d.close();
  d.querySelectorAll('[data-send]').forEach(b => b.onclick = () => rpSend(b.dataset.send));
}
rpOpen();

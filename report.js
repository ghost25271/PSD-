'use strict';
/* «Повідомити про помилку»: збирає лише технічні дані (без посилань, назв плиток, імені, паролів),
   показує їх користувачеві для перевірки й відкриває обране місце відправки.
   Завантажується ліниво — лише після натискання кнопки, тож на швидкість нової вкладки не впливає.
   Куди надсилати — змініть три значення нижче:
     gh   — репозиторій GitHub (Issues мають бути ввімкнені)
     mail — адреса Gmail, на яку приходять звіти (порожньо — користувач впише адресу сам)
     tg   — ім'я користувача/каналу в Telegram без @ (порожньо — користувач сам обере чат) */
const REPORT_CFG = { gh: 'ghost25271/PSD-', mail: 'devsupportproject@gmail.com', tg: 'ghost' };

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
const rpTg = () => String(REPORT_CFG.tg || '').trim().replace(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\//i, '').replace(/^@+/, '').replace(/[/?#].*$/, '');   // приймає ghost, @ghost і https://t.me/ghost
const rpUrl = {
  gh: (ti, bo) => 'https://github.com/' + REPORT_CFG.gh + '/issues/new?title=' + rpEnc(ti) + '&body=' + rpEnc(bo),
  gm: (ti, bo) => 'https://mail.google.com/mail/?view=cm&fs=1&to=' + rpEnc(REPORT_CFG.mail) + '&su=' + rpEnc(ti) + '&body=' + rpEnc(bo),
  tg: (ti, bo) => rpTg() ? (/^\d{5,}$/.test(rpTg()) ? 'tg://user?id=' + rpTg() : 'https://t.me/' + rpEnc(rpTg())) : 'https://t.me/share/url?url=' + rpEnc(' ') + '&text=' + rpEnc(ti + '\n\n' + bo)
};
const RP_LIM = { gh: 6000, gm: 1800, tg: 3500 };   // безпечні довжини адреси/тексту для кожного сервісу

async function rpSend(kind) {
  const sum = $('#rp-s').value.trim(), what = $('#rp-d').value.trim(), tech = $('#rp-i').value.trim();
  if (!sum) { $('#rp-s').focus(); return; }
  const ti = '[v' + chrome.runtime.getManifest().version + '] ' + sum, full = (what ? what + '\n\n' : '') + '---\n' + tech;
  try { localStorage.setItem('sdrp', kind); } catch { }
  // у буфер кладемо завжди повний звіт: якщо сервіс обрізав текст або не підставив його, достатньо вставити
  let copied = false; try { await navigator.clipboard.writeText(ti + '\n\n' + full); copied = true; } catch { }
  const note = $('#rp-n');
  if (kind === 'copy') { note.textContent = copied ? L('bug_copied') : ''; return; }
  const cut = (x, n) => x.length > n ? x.slice(0, n) + '\n…' : x;
  window.open(rpUrl[kind](ti, kind === 'tg' && rpTg() ? '' : cut(full, RP_LIM[kind])), '_blank', 'noopener');
  note.textContent = (kind === 'tg' && rpTg()) || full.length > RP_LIM[kind] ? L('bug_paste') : '';
}

async function rpOpen() {
  const d = $('#rp'); $('#rp-n').textContent = '';
  $('#rp-i').value = '…'; d.showModal(); $('#rp-s').focus();
  $('#rp-i').value = await rpCollect();
  let last = 'gh'; try { last = localStorage.getItem('sdrp') || 'gh'; } catch { }
  d.querySelectorAll('[data-send]').forEach(b => b.classList.toggle('last', b.dataset.send === last));
}
if (!$('#rp').dataset.on) {
  const d = $('#rp'); d.dataset.on = 1;
  $('#rp-x').onclick = () => d.close();
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.querySelectorAll('[data-send]').forEach(b => b.onclick = () => rpSend(b.dataset.send));
}
rpOpen();

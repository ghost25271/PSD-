// Блокуючий мікро-скрипт: миттєво малює збережений фон, поки основні дані ще читаються зі сховища.
try {
  const c = JSON.parse(localStorage.getItem('sdp')), r = document.documentElement.style;
  if (c) {
    r.setProperty('--dim', c.bt === 'image' ? c.dim : 0);
    const t = c.bt === 'image' && c.bi && localStorage.getItem('sdbk') === c.bi && localStorage.getItem('sdb');
    r.background = t ? `url(${t}) center/cover ${c.c1}` : c.bt === 'gradient' ? `linear-gradient(135deg,${c.c1},${c.c2})` : c.c1;
  }
} catch (e) { }
// Журнал помилок для кнопки «Повідомити про помилку»: останні 8, пишемо лише коли помилка справді трапилась.
try {
  const log = (m, s) => { try { const a = JSON.parse(localStorage.getItem('sderr') || '[]'), x = String(m).slice(0, 240) + (s ? ' @ ' + String(s).slice(0, 200) : ''); if (a[a.length - 1] === x) return; a.push(x); localStorage.setItem('sderr', JSON.stringify(a.slice(-8))); } catch (e) { } };
  addEventListener('error', e => log(e.message, e.filename && e.filename.split('/').pop() + ':' + e.lineno + ':' + e.colno));
  addEventListener('unhandledrejection', e => { const r = e.reason; log('Promise: ' + (r && r.message || r), r && r.stack && String(r.stack).split('\n')[1]); });
} catch (e) { }

// Demo-only chrome: the banner, its buttons, and in-app handling of the app's plain links.
import { KEY as ADMIN_KEY } from './auth';

const base = import.meta.env.BASE_URL;

const banner = document.createElement('div');
banner.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;' +
  'padding:8px 12px;background:#c8e64a;color:#0f1f0f;font:600 13px system-ui,sans-serif';
banner.append('Demo, made-up data. Changes stay in this tab.');

function button(label, onClick) {
  const el = document.createElement('button');
  el.textContent = label;
  el.style.cssText = 'border:1px solid #0f1f0f;border-radius:6px;background:transparent;color:inherit;' +
    'font:inherit;padding:4px 10px;cursor:pointer';
  el.addEventListener('click', onClick);
  banner.append(el);
}

button('Try as admin', () => {
  sessionStorage.setItem(ADMIN_KEY, '1');
  window.location.assign(base + 'admin');
});
button('Reset demo', () => {
  sessionStorage.clear();
  window.location.assign(base);
});
document.body.prepend(banner);

// The app links to "/schedule" and the like, which would leave the /defi-webpage/ folder.
document.addEventListener('click', (event) => {
  const href = event.target.closest?.('a')?.getAttribute('href');
  if (!href?.startsWith('/') || event.button !== 0 || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  window.location.assign(base + href.slice(1));
});

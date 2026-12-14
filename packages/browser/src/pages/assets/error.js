// A page that could not be opened. The address and the reason come from the browser in the query; they are shown as text.
(() => {
  const { t, apply } = window.QuI18n;
  const $ = (id) => document.getElementById(id);
  apply(document);
  const params = new URLSearchParams(location.search);
  const url = params.get('url') ?? '';
  let host = url;
  try { host = new URL(url).host || url; } catch { /* shown as typed */ }
  document.title = t('err.title');
  $('sub').textContent = t('err.sub', { host });
  $('code').textContent = `${t('err.code', { code: params.get('code') ?? '?' })} ${params.get('reason') ?? ''}`.trim();
  // Again only the address that failed, and only a web address.
  $('retry').addEventListener('click', () => {
    let again = null;
    try { again = new URL(url); } catch { /* not an address */ }
    if (again && (again.protocol === 'http:' || again.protocol === 'https:')) location.assign(again.href);
  });
  // Through Tor or a VPN provider's proxy, the reason is often the route, not the site.
  const via = params.get('via');
  if (via === 'tor' || via === 'custom') {
    $('via').hidden = false;
    $('via').textContent = t(via === 'tor' ? 'err.viaTor' : 'err.viaCustom');
    $('settings').hidden = false;
  }
})();

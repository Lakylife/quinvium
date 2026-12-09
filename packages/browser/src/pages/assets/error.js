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
  $('retry').addEventListener('click', () => { if (/^https?:\/\//i.test(url)) location.href = url; });
})();

// The wallet, block tape and embedded Explorer share the desktop's existing node poll.
(() => {
  const catchingUp = (s) => !!s && (s.syncing || s.behind > 3);
  const CATCH_UP_MS = 15_000;

  /** One request for a window of summaries. Never queue older windows behind a slow read. */
  function headUpdates({ limit, read, draw, clear, wallet, now = () => performance.now() }) {
    let head, drawn, nextAt = 0, pending, windowRows = [];
    function reset() {
      pending?.abort();
      pending = head = drawn = null;
      windowRows = [];
      nextAt = 0;
      clear();
    }
    async function update(stats, visible) {
      if (!stats || !Number.isSafeInteger(stats.height)) return;
      if (head && (head.chainId !== stats.chainId || head.network !== stats.network || stats.height < head.height)) reset();
      if (!visible) return;
      const syncing = catchingUp(stats);
      const caughtUp = catchingUp(head) && !syncing;
      const changed = !head || stats.height !== head.height || stats.headHash !== head.headHash;
      if (!changed && !caughtUp && drawn) return;
      if (syncing && now() < nextAt) return;
      if (pending) {
        if (!caughtUp) return;
        pending.abort();
      }
      if (changed || caughtUp) wallet();
      head = stats;
      nextAt = now() + CATCH_UP_MS;
      const request = pending = new AbortController();
      try {
        // At the tip, one newly mined block needs just one summary. Reuse
        // previous summaries only if the new row links to their exact head.
        const previous = windowRows[0];
        const single = !syncing && previous && stats.height === previous.number + 1
          && windowRows.length === Math.min(limit, stats.height);
        let rows = await read(request.signal, single ? 1 : limit).catch(() => null);
        if (request.signal.aborted) return;
        if (single && Array.isArray(rows) && rows.length) {
          if (rows[0].number === stats.height && previous.hash && rows[0].parentHash === previous.hash) {
            rows = rows.concat(windowRows);
          } else {
            // A reorganization or another block during the read invalidates the
            // cached window. Fetch one complete replacement even if sync stops here.
            windowRows = [];
            rows = await read(request.signal, limit).catch(() => null);
            if (request.signal.aborted) return;
            if (!Array.isArray(rows) || !rows.length) clear();
          }
        }
        // On timeout retry even when the height is unchanged.
        drawn = Array.isArray(rows) && rows.length > 0;
        if (drawn) {
          windowRows = rows.slice(0, limit);
          draw(windowRows);
        }
      } finally {
        if (pending === request) pending = null;
      }
    }
    return { reset, update };
  }

  /** The latest requested route wins, even while the local HTTP server is starting.
   * Retry a failed load only after a successful stats poll and only a bounded number
   * of times. A slow page that is still loading is left alone. */
  function explorerPages({ view, navigate, loading, ready, failed, now = () => performance.now() }) {
    const waits = [1000, 4000, 12000];
    let url, route, state = 'idle', attempt = 0, retryAt = 0, generation = 0;
    const sameOrigin = (value) => {
      try { return new URL(value).origin === new URL(url).origin; } catch { return false; }
    };
    function fail(message) {
      if (state === 'failed' || !url) return;
      state = 'failed';
      retryAt = now() + (waits[attempt] ?? Infinity);
      failed(message);
    }
    function load(target) {
      const first = !url;
      url = target;
      state = 'loading';
      const ticket = ++generation;
      loading();
      try {
        if (first) view.src = url;
        else view.loadURL(url).catch((e) => {
          if (ticket === generation && state === 'loading' && e.code !== 'ERR_ABORTED') fail(e.message);
        });
      } catch (e) { fail(e.message); }
    }
    function reload(target = url) {
      attempt = 0;
      if (target) load(target);
    }
    function show(target, page) {
      route = page;
      if (target !== url || state === 'failed') reload(target);
      else if (state === 'ready') navigate(route);
    }
    function onNodeAnswer() {
      if (state !== 'failed' || now() < retryAt) return;
      attempt++;
      load(url);
    }
    view.addEventListener('did-fail-load', (e) => {
      if (e.errorCode === -3 || e.isMainFrame === false || (e.validatedURL && !sameOrigin(e.validatedURL))) return;
      fail(`${e.errorCode} ${e.errorDescription} ${e.validatedURL ?? ''}`.trim());
    });
    view.addEventListener('render-process-gone', (e) => fail(`renderer: ${e.details?.reason ?? e.reason ?? 'gone'}`));
    view.addEventListener('did-finish-load', () => {
      // Chromium can finish an internal error document after did-fail-load.
      if (state !== 'loading' || !sameOrigin(view.getURL())) return;
      state = 'ready';
      attempt = 0;
      ready();
      navigate(route);
    });
    return { show, reload, onNodeAnswer };
  }

  const api = { catchingUp, headUpdates, explorerPages };
  if (typeof window !== 'undefined') window.NodeRefresh = api;
  else module.exports = api;
})();

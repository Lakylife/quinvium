// One JSON-RPC call to one node. The answer of a node that answered (even with an error) is final; only a node that
// does not answer, answers with a server error or is overloaded counts as down, so the caller may try another one.

/** The node answered with an error: the request itself is wrong, another node would say the same. */
export class RpcError extends Error {
  constructor(message, code, data) {
    super(message || 'The node refused the request');
    this.code = code;
    this.data = data;
    this.answered = true;
  }
}

/** The node did not answer properly. */
export class NodeDown extends Error {
  constructor(message) {
    super(message || 'The node does not answer');
    this.down = true;
  }
}

let nextId = 1;

/**
 * @param {typeof fetch} fetchFn
 * @param {string} url
 * @param {string} method
 * @param {unknown[]} params
 * @param {number} timeoutMs
 */
export async function post(fetchFn, url, method, params = [], timeoutMs = 10_000) {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      ctrl?.abort();
      reject(new NodeDown(`No answer within ${Math.round(timeoutMs / 1000)} s`));
    }, timeoutMs);
  });
  try {
    const request = (async () => {
      let res;
      try {
        res = await fetchFn(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }),
          signal: ctrl?.signal,
        });
      } catch (e) {
        throw new NodeDown(e?.message);
      }
      if (res.status >= 500 || res.status === 429) throw new NodeDown(`HTTP ${res.status}`);
      let data;
      try {
        data = await res.json();
      } catch {
        throw new NodeDown('Not a JSON-RPC answer');
      }
      if (data?.error) throw new RpcError(data.error.message, data.error.code, data.error.data);
      if (!data || !('result' in data)) throw new NodeDown('Not a JSON-RPC answer');
      return data.result;
    })();
    return await Promise.race([request, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// Test harness: authenticate to the admin /api like the console UI does —
// fetch the same-origin page, extract the injected console token, send it
// as X-NIKA-Console-Token. Send header 'x-nika-no-console-auth: 1' to opt
// out (negative auth tests); the marker is stripped before sending.
const rawFetch = globalThis.fetch.bind(globalThis);
const tokenByOrigin = new Map();
async function consoleToken(origin) {
  if (!tokenByOrigin.has(origin)) {
    tokenByOrigin.set(origin, (async () => {
      try {
        const html = await (await rawFetch(origin + '/')).text();
        const m = html.match(/name="nika-console-token" content="([^"]+)"/);
        return m && !m[1].startsWith('__') ? m[1] : null;
      } catch { return null; }
    })());
  }
  return tokenByOrigin.get(origin);
}
globalThis.fetch = async (input, init = {}) => {
  try {
    const url = typeof input === 'string' ? input : input?.url || '';
    const u = new URL(url, 'http://127.0.0.1');
    if (u.pathname.startsWith('/api/')) {
      const headers = new Headers(init.headers || (typeof input !== 'string' ? input.headers : undefined));
      const optOut = headers.has('x-nika-no-console-auth');
      headers.delete('x-nika-no-console-auth');
      if (!optOut && !headers.has('x-nika-console-token')) {
        const tok = await consoleToken(u.origin);
        if (tok) headers.set('x-nika-console-token', tok);
      }
      init = { ...init, headers };
      const res = await rawFetch(input, init);
      if (res.status === 401 && !optOut) { // server restarted: token rotated
        tokenByOrigin.delete(u.origin);
        const tok = await consoleToken(u.origin);
        if (tok) { headers.set('x-nika-console-token', tok);
          return rawFetch(input, { ...init, headers }); }
      }
      return res;
    }
  } catch {}
  return rawFetch(input, init);
};

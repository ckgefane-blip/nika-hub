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
        const r = await rawFetch(origin + '/'); await r.text();
        const c = (r.headers.get('set-cookie') || '').split(';')[0];
        return c.startsWith('nika_console=') ? c : null;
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
      if (!optOut && !headers.has('cookie')) {
        const tok = await consoleToken(u.origin);
        if (tok) headers.set('cookie', tok);
      }
      init = { ...init, headers };
      const res = await rawFetch(input, init);
      if (res.status === 401 && !optOut) { // server restarted: token rotated
        tokenByOrigin.delete(u.origin);
        const tok = await consoleToken(u.origin);
        if (tok) { headers.set('cookie', tok);
          return rawFetch(input, { ...init, headers }); }
      }
      return res;
    }
  } catch {}
  return rawFetch(input, init);
};

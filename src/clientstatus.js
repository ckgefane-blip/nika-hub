'use strict';
/* rc.60: is a client's displayed "last real request" current evidence
   for THIS gateway process/version, or stale history?
   A request is current only when it was served by the running boot
   (same boot_id; legacy rows without a stamp must be at/after boot_at)
   on the running version, and the owner has not cleared that exact
   request from the displayed status. History rows are never deleted:
   stale/cleared only changes how the status card presents them. */
function assessLastRequest(lr, ctx) {
  ctx = ctx || {};
  if (!lr) return { present: false, current: false, stale: false,
    cleared: false, reason: 'no_request' };
  const cleared = !!(ctx.clearedRequestId && lr.id &&
    String(lr.id) === String(ctx.clearedRequestId));
  let reason = 'current';
  if (cleared) reason = 'cleared_by_owner';
  else if (lr.hub_version && ctx.version &&
      String(lr.hub_version) !== String(ctx.version))
    reason = 'older_version';
  else if (lr.boot_id && ctx.bootId &&
      String(lr.boot_id) !== String(ctx.bootId))
    reason = 'previous_process';
  else if (!lr.boot_id && ctx.bootAt && lr.created_at &&
      String(lr.created_at) < String(ctx.bootAt))
    reason = 'before_current_process';
  const current = reason === 'current';
  return { present: true, current, stale: !current, cleared, reason };
}
function staleNote(lr, a, ctx) {
  if (!lr || !a || a.current) return null;
  const ver = (ctx && ctx.version) || 'current version';
  const when = lr.hub_version ? ' on ' + lr.hub_version : '';
  if (a.cleared)
    return 'Displayed status refreshed by you — the request above is ' +
      'history only (kept in Activity). Send a new request from this ' +
      'app to verify ' + ver + '.';
  return 'Historical request' + when + ', before the current gateway (' +
    ver + ') started — not current status, kept in Activity. Send a ' +
    'new request from this app to verify this build.';
}
module.exports = { assessLastRequest, staleNote };

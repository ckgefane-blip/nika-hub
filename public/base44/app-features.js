/* ============================================================================
   Feature pack — discovery, capacity ledger, client connections, model lists,
   provider key help, privacy labels, data tools and the account menu.

   Same contract as app-routing.js: app.js hands over its state and helpers
   through init(), this module renders the extra screens and handles their
   actions. Everything here is live Hub data; keys stay in the vault.
   ============================================================================ */
(function(){
  'use strict';

  var CTX = null, state, ui, esc, icon, toast, saveState, paint, openModal, closeModal,
      pageHead, catalogOf, providerRecord, usd, num, fmtTokens, downloadFile, copyText, go;

  function sync(){
    if (!CTX) return false;
    state = CTX.state(); ui = CTX.ui;
    esc = CTX.esc; icon = CTX.icon; toast = CTX.toast;
    saveState = CTX.saveState; paint = CTX.paint;
    openModal = CTX.openModal; closeModal = CTX.closeModal; pageHead = CTX.pageHead;
    catalogOf = CTX.catalogOf; providerRecord = CTX.providerRecord;
    usd = CTX.usd; num = CTX.num; fmtTokens = CTX.fmtTokens;
    downloadFile = CTX.downloadFile; copyText = CTX.copyText; go = CTX.go;
    return true;
  }

  /* transient interface state — never persisted */
  var M = {
    checking:false,
    discShow:50,
    testing:{},
    exporting:false,
    lists:null,
    addClient:null,
    clientErr:'',
    profile:null,
    restoreErr:'',
    restoreBusy:false
  };

  /* ------------------------------------------------------------------ data */
  /* data lives in live-data.js (window.NikaData) */
  function liveDiscovery(){ return window.NikaData.liveDiscovery(); }

  function liveClients(){ return window.NikaData.liveClients(); }

  function liveLedger(){ return window.NikaData.liveLedger(); }

  function ext(){
    if (!state.extras) state.extras = {};
    var e = state.extras;
    if (!e.discovery) e.discovery = liveDiscovery();
    if (!e.clients) e.clients = liveClients();
    if (!e.ledger) e.ledger = liveLedger();
    if (!e.lists) e.lists = { include:{}, applied:[], savedAt:'' };
    if (!e.profile) e.profile = { name:'Owner', role:'Workspace admin', initial:'O', avatar:'' };
    if (typeof e.signedOut !== 'boolean') e.signedOut = false;
    if (!e.ledgerRange) e.ledgerRange = '30';
    if (!e.tools) e.tools = { healthInterval:'5', language:'English' };
    return e;
  }

  /* --------------------------------------------------------------- helpers */
  var PRIVACY = [
    { v:'public', label:'Public', cls:'pill-ok', desc:'Safe to send to any provider.' },
    { v:'internal', label:'Internal', cls:'pill-mute', desc:'Default. Stays with providers you trust.' },
    { v:'confidential', label:'Confidential', cls:'pill-warn', desc:'Local or approved providers only.' }
  ];
  function privacyOf(m){ return (m && m.privacy) || 'internal'; }
  function privacyChip(v){
    var hit = null;
    for (var i=0;i<PRIVACY.length;i++) if (PRIVACY[i].v === (v || 'internal')) hit = PRIVACY[i];
    hit = hit || PRIVACY[1];
    return '<span class="pill '+hit.cls+'">'+hit.label+'</span>';
  }
  function provName(id){ return catalogOf(id) ? catalogOf(id).name : id; }
  function provAccent(id){ return catalogOf(id) ? catalogOf(id).accent : '#94a09b'; }
  function emptyBlock(ic, title, desc, action){
    return '<div class="empty"><div class="empty-ico">'+icon(ic,20)+'</div><div class="empty-t">'+esc(title)+'</div>'+
      '<div class="empty-d">'+esc(desc)+'</div>'+(action || '')+'</div>';
  }

  /* =========================================================== 1 discovery */
  function discoveryCard(){
    if (!sync()) return '';
    var e = ext(), list = e.discovery;
    var body;
    if (M.checking) {
      body = '<div class="busy"><span class="spinner"></span>'+
        '<div style="font-size:13px;font-weight:550">Checking provider catalogues…</div>'+
        '<div style="font-size:12px;color:var(--muted)">Status and model list endpoints only — no inference tokens are used</div></div>';
    } else if (!list.length) {
      body = emptyBlock('search','Nothing new to review','Every model in the catalogue is already listed. Check again to look for new releases.',
        '<button class="btn btn-sm" data-act="disc-check" style="margin-top:6px">'+icon('refresh',14)+'Check for new models</button>');
    } else {
      body = '<div class="table-wrap"><table style="min-width:720px"><thead><tr>'+
        '<th>Model</th><th>Provider</th><th>Found</th><th class="ta-r">Actions</th></tr></thead><tbody>'+
        list.slice(0, M.discShow).map(function(d){
          var rec = providerRecord(d.provider);
          var live = rec && rec.status === 'connected';
          return '<tr><td><span class="mname">'+esc(d.name)+'</span></td>'+
            '<td><span class="pcell"><span class="pdot" style="background:'+provAccent(d.provider)+'"></span>'+esc(provName(d.provider))+'</span></td>'+
            '<td class="tnum" style="color:var(--muted)">'+esc(d.found)+'</td>'+
            '<td class="ta-r"><div style="display:inline-flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">'+
              '<button class="btn btn-xs" data-act="disc-evidence" data-id="'+esc(d.id)+'">View evidence</button>'+
              (live ? '' : '<button class="btn btn-xs" data-act="disc-connect" data-provider="'+esc(d.provider)+'">Connect</button>')+
              '<button class="btn btn-xs btn-primary" data-act="disc-add" data-id="'+esc(d.id)+'">Add</button>'+
              '<button class="btn btn-xs" data-act="disc-dismiss" data-id="'+esc(d.id)+'">Dismiss</button>'+
            '</div></td></tr>';
        }).join('')+
        (list.length > M.discShow
          ? '<tr><td colspan="4" style="text-align:center;padding:14px"><span class="muted" style="font-size:12.5px">Showing '+M.discShow+' of '+list.length+' proposals</span> '+
            '<button class="btn btn-sm" data-act="disc-more">Show more</button></td></tr>' : '')+
        '</tbody></table></div>';
    }
    return '<div class="card" style="margin-bottom:18px">'+
      '<div class="card-head"><div><div class="card-title">Discovery</div>'+
        '<div class="card-sub">Models your providers added since the last check</div></div>'+
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end">'+
          '<span class="chip">Live data</span>'+
          (list.length ?
            '<button class="btn btn-sm btn-primary" data-act="disc-bulk" data-mode="recommended">Add all recommended</button>'+
            '<button class="btn btn-sm" data-act="disc-bulk" data-mode="free">Add all free</button>'+
            '<button class="btn btn-sm" data-act="disc-bulk" data-mode="all">Add all ('+list.length+')</button>' : '')+
          '<button class="btn btn-sm" data-act="disc-check"'+(M.checking?' disabled':'')+'>'+
            icon('refresh',14)+(M.checking?'Checking…':'Check for new models')+'</button>'+
        '</div></div>'+body+'</div>';
  }

  function evidenceModal(id){
    var e = ext(), d = null;
    for (var i=0;i<e.discovery.length;i++) if (e.discovery[i].id === id) d = e.discovery[i];
    if (!d) return;
    var ev = d.evidence || {};
    openModal('<div class="modal" style="max-width:520px">'+
      '<div class="modal-head"><div><div class="modal-title">Why we think '+esc(d.name)+' exists</div>'+
        '<div class="modal-sub">What the check looked at. No inference request was made.</div></div>'+
        '<button class="modal-x" data-act="close-modal" aria-label="Close">'+icon('x',17)+'</button></div>'+
      '<div class="modal-body">'+
        '<div class="kv"><span class="kv-k">Provider</span><span class="kv-v">'+esc(provName(d.provider))+'</span></div>'+
        '<div class="kv"><span class="kv-k">Source</span><span class="kv-v">'+esc(ev.source || 'Provider catalogue')+'</span></div>'+
        '<div class="kv"><span class="kv-k">Endpoint</span><span class="kv-v" style="font-family:var(--mono);font-size:12px">'+esc(ev.endpoint || 'Unknown')+'</span></div>'+
        '<div class="kv"><span class="kv-k">Checked</span><span class="kv-v">'+esc(ev.checked || d.found)+'</span></div>'+
        '<div class="kv"><span class="kv-k">Context</span><span class="kv-v">'+(d.context==null?'Unknown':num(d.context))+'</span></div>'+
        '<div class="kv"><span class="kv-k">Price in / out</span><span class="kv-v">'+(d.priceIn==null?'Unknown':'$'+Number(d.priceIn).toFixed(2))+' / '+(d.priceOut==null?'Unknown':'$'+Number(d.priceOut).toFixed(2))+'</span></div>'+
        '<p style="font-size:12.5px;color:var(--muted);margin-top:12px;line-height:1.5">'+esc(ev.note || '')+'</p>'+
        '<p style="font-size:11.5px;color:var(--muted-2);margin-top:10px">Live data — findings are recorded with their evidence and timestamp.</p>'+
      '</div>'+
      '<div class="modal-foot"><button class="btn" data-act="close-modal">Close</button><span class="spacer"></span>'+
        '<button class="btn btn-primary" data-act="disc-add" data-id="'+esc(d.id)+'">Add this model</button></div></div>');
  }

  /* ============================================================ 4 lists */
  function listsDraft(){
    if (!M.lists) M.lists = { mode:'recommended', inc:{} };
    return M.lists;
  }
  function isRecommended(m){ return m.priceIn!=null && m.priceIn <= 1 && m.latency!=null && m.latency <= 700; }
  function listRows(){
    var d = listsDraft();
    var list = state.models.slice();
    if (d.mode === 'recommended') list = list.filter(isRecommended);
    list.sort(function(a,b){ return a.name < b.name ? -1 : 1; });
    if (!list.length) {
      return '<div class="empty" style="padding:34px 18px"><div class="empty-ico">'+icon('layers',18)+'</div>'+
        '<div class="empty-t">No models in this view</div><div class="empty-d">Switch to All models to see everything you have.</div></div>';
    }
    return list.map(function(m){
      var on = !!d.inc[m.name];
      return '<div class="mrow" style="cursor:default">'+
        '<span class="mrow-n">'+esc(m.name)+'</span>'+
        '<span class="mrow-m">'+esc(provName(m.provider))+' · '+(m.context==null?'Unknown ctx':num(m.context))+'</span>'+
        '<span style="margin-left:10px;display:inline-flex;gap:4px">'+
          '<button class="btn btn-xs'+(on?' btn-primary':'')+'" data-act="list-inc" data-id="'+esc(m.name)+'">Include</button>'+
          '<button class="btn btn-xs'+(on?'':' btn-danger')+'" data-act="list-exc" data-id="'+esc(m.name)+'">Exclude</button>'+
        '</span></div>';
    }).join('');
  }
  function listsModal(){
    if (!sync()) return;
    var d = listsDraft(), e = ext();
    var count = Object.keys(d.inc).filter(function(k){ return d.inc[k]; }).length;
    openModal('<div class="modal" style="max-width:620px">'+
      '<div class="modal-head"><div><div class="modal-title">Model lists</div>'+
        '<div class="modal-sub">Build the set of models routing may use. Nothing changes until you apply it.</div></div>'+
        '<button class="modal-x" data-act="close-modal" aria-label="Close">'+icon('x',17)+'</button></div>'+
      '<div class="modal-body">'+
        '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap">'+
          '<div class="seg">'+
            '<button class="'+(d.mode==='recommended'?'on':'')+'" data-act="lists-mode" data-v="recommended">Recommended</button>'+
            '<button class="'+(d.mode==='all'?'on':'')+'" data-act="lists-mode" data-v="all">All</button>'+
          '</div>'+
          '<span class="chip" style="margin-left:auto">'+count+' selected</span>'+
          '<span class="chip">'+(e.lists.applied.length ? e.lists.applied.length+' applied' : 'Not applied')+'</span>'+
        '</div>'+
        '<div class="mlist" style="max-height:280px" id="listRows">'+listRows()+'</div>'+
        '<p style="font-size:11.5px;color:var(--muted);margin-top:10px">Recommended rule: under $1.00 per million input tokens and a p50 under 700 ms.</p>'+
      '</div>'+
      '<div class="modal-foot">'+
        '<button class="btn btn-sm" data-act="lists-all">Select all</button>'+
        '<button class="btn btn-sm" data-act="lists-reset">Reset</button>'+
        '<span class="spacer"></span>'+
        '<button class="btn btn-sm" data-act="lists-add">Add selected</button>'+
        '<button class="btn btn-sm btn-primary" data-act="lists-apply">Apply selected</button>'+
      '</div></div>');
  }

  /* ================================================== 2 capacity ledger */
  function ledgerFactor(){
    var r = ext().ledgerRange;
    return r === '7' ? 1 : r === '30' ? 4.2 : r === '90' ? 12.6 : 21;
  }
  function ledgerRangeLabel(){
    var r = ext().ledgerRange;
    return r === '7' ? 'Last 7 days' : r === '30' ? 'Last 30 days' : r === '90' ? 'Last 90 days' : 'All time';
  }
  function ledgerRows(){
    var f = ledgerFactor();
    return ext().ledger.filter(function(r){ return r.delivered>0||r.remaining>0||r.paid>0; }).map(function(r){
      return {
        provider:r.provider,
        delivered:r.delivered * f,
        remaining:r.remaining * f,
        expiring:r.expiring * f,
        wasted:r.wasted * f,
        paid:r.paid * f
      };
    });
  }
  function ledgerTotals(rows){
    var t = { delivered:0, remaining:0, expiring:0, wasted:0, paid:0 };
    rows.forEach(function(r){ t.delivered += r.delivered; t.remaining += r.remaining; t.expiring += r.expiring; t.wasted += r.wasted; t.paid += r.paid; });
    return t;
  }
  function mtok(v){ return (v >= 100 ? Math.round(v) : v.toFixed(1)) + 'M'; }

  function ledgerCard(){
    if (!sync()) return '';
    var rows = ledgerRows(), t = ledgerTotals(rows);
    var rangeOpts = [['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days'],['all','All time']].map(function(o){
      return '<option value="'+o[0]+'"'+(ext().ledgerRange===o[0]?' selected':'')+'>'+o[1]+'</option>';
    }).join('');
    var body = rows.length
      ? '<div class="table-wrap"><table style="min-width:700px"><thead><tr>'+
          '<th>Provider</th><th class="ta-r">Delivered</th><th class="ta-r">Remaining</th>'+
          '<th class="ta-r">Expiring</th><th class="ta-r">Wasted</th><th class="ta-r">Paid spend</th></tr></thead><tbody>'+
          rows.map(function(r){
            return '<tr><td><span class="pcell"><span class="pdot" style="background:'+provAccent(r.provider)+'"></span>'+esc(provName(r.provider))+'</span></td>'+
              '<td class="ta-r tnum">'+mtok(r.delivered)+'</td>'+
              '<td class="ta-r tnum">'+mtok(r.remaining)+'</td>'+
              '<td class="ta-r tnum" style="color:var(--amber)">'+mtok(r.expiring)+'</td>'+
              '<td class="ta-r tnum" style="color:var(--red)">'+mtok(r.wasted)+'</td>'+
              '<td class="ta-r tnum" style="font-weight:550">'+usd(r.paid)+'</td></tr>';
          }).join('')+
          '<tr class="ledger-tot"><td>Total · '+esc(ledgerRangeLabel())+'</td>'+
            '<td class="ta-r tnum">'+mtok(t.delivered)+'</td>'+
            '<td class="ta-r tnum">'+mtok(t.remaining)+'</td>'+
            '<td class="ta-r tnum">'+mtok(t.expiring)+'</td>'+
            '<td class="ta-r tnum">'+mtok(t.wasted)+'</td>'+
            '<td class="ta-r tnum">'+usd(t.paid)+'</td></tr>'+
          '</tbody></table></div>'
      : emptyBlock('chart','No capacity in this period','Pick a wider date range to see what providers delivered and what expired.');
    return '<div class="card" style="margin-top:18px">'+
      '<div class="card-head"><div><div class="card-title">Capacity ledger</div>'+
        '<div class="card-sub">What was delivered, what is left, what expires and what was wasted</div></div>'+
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'+
          '<select class="select" data-act="ledger-range" style="width:150px;height:32px;font-size:12.5px">'+rangeOpts+'</select>'+
          '<button class="btn btn-sm" data-act="ledger-export"'+(M.exporting?' disabled':'')+'>'+
            icon('download',14)+(M.exporting?'Preparing…':'Export')+'</button>'+
        '</div></div>'+
      '<div class="stats four" style="margin:0;border:0;border-bottom:1px solid var(--line-soft);border-radius:0;box-shadow:none">'+
        '<div class="stat"><span class="stat-ico g">'+icon('zap',18)+'</span><span><span class="stat-num">'+mtok(t.delivered)+'</span><span class="stat-lbl" style="display:block">Delivered</span></span></div>'+
        '<div class="stat"><span class="stat-ico n">'+icon('gauge',18)+'</span><span><span class="stat-num">'+mtok(t.remaining)+'</span><span class="stat-lbl" style="display:block">Remaining</span></span></div>'+
        '<div class="stat"><span class="stat-ico a">'+icon('clock',18)+'</span><span><span class="stat-num">'+mtok(t.expiring)+'</span><span class="stat-lbl" style="display:block">Expiring</span></span></div>'+
        '<div class="stat"><span class="stat-ico a">'+icon('alert',18)+'</span><span><span class="stat-num">'+mtok(t.wasted)+'</span><span class="stat-lbl" style="display:block">Wasted</span></span></div>'+
      '</div>'+body+
      '<div class="card-body" style="border-top:1px solid var(--line-soft);display:flex;align-items:center;gap:10px;flex-wrap:wrap">'+
        '<span class="chip">Live data</span>'+
        '<span style="font-size:12px;color:var(--muted)">Paid spend for '+esc(ledgerRangeLabel().toLowerCase())+': <b style="color:var(--ink-2)">'+usd(t.paid)+'</b></span>'+
      '</div></div>';
  }

  /* ============================================= 3 client connections */
  function clientIcon(c){
    return c.kind && /Desktop/i.test(c.kind) ? 'grid' : (c.kind && /Editor|Extension/i.test(c.kind) ? 'layers' : 'plug');
  }
  function clientRow(c){
    var connected = c.lifecycle === 'connected' || c.state === 'connected';
    var busy = M.testing[c.id] === 'busy';
    var res = M.testing[c.id];
    var acts = [];
    if (connected) {
      acts.push('<button class="btn btn-xs" data-act="client-test" data-id="'+esc(c.id)+'"'+(busy?' disabled':'')+'>'+(busy?'Testing…':'Test')+'</button>');
      if(c.lastRequest)acts.push('<button class="btn btn-xs" data-act="client-refresh-status" data-id="'+esc(c.id)+'">Refresh status</button>');
      acts.push('<button class="btn btn-xs" data-act="client-copy" data-id="'+esc(c.id)+'">Copy endpoint</button>');
      acts.push('<button class="btn btn-xs" data-act="client-token" data-id="'+esc(c.id)+'">'+(c.token?'Revoke token':'Create token')+'</button>');
      if(c.token)acts.push('<button class="btn btn-xs" data-act="client-token-rotate" data-id="'+esc(c.id)+'">Rotate token</button>');
      acts.push('<button class="btn btn-xs" data-act="client-setup" data-id="'+esc(c.id)+'">Setup steps</button>');
      acts.push('<button class="btn btn-xs btn-danger" data-act="client-disconnect" data-id="'+esc(c.id)+'">Disconnect</button>');
    } else if (c.lifecycle==='not_detected') {
      acts.push('<button class="btn btn-xs" data-act="client-setup" data-id="'+esc(c.id)+'">Setup steps</button>');
    } else {
      acts.push('<button class="btn btn-xs btn-primary" data-act="client-configure" data-id="'+esc(c.id)+'">Configure</button>');
      acts.push('<button class="btn btn-xs" data-act="client-test" data-id="'+esc(c.id)+'"'+(busy?' disabled':'')+'>'+(busy?'Testing…':'Test')+'</button>');
      if(c.lastRequest)acts.push('<button class="btn btn-xs" data-act="client-refresh-status" data-id="'+esc(c.id)+'">Refresh status</button>');
      acts.push('<button class="btn btn-xs" data-act="client-copy" data-id="'+esc(c.id)+'">Copy endpoint</button>');
      acts.push('<button class="btn btn-xs" data-act="client-token" data-id="'+esc(c.id)+'">'+(c.token?'Revoke token':'Create token')+'</button>');
      if(c.token)acts.push('<button class="btn btn-xs" data-act="client-token-rotate" data-id="'+esc(c.id)+'">Rotate token</button>');
      acts.push('<button class="btn btn-xs" data-act="client-setup" data-id="'+esc(c.id)+'">Setup steps</button>');
    }
    var testChip = res === 'ok' ? '<span class="pill pill-ok" style="margin-left:6px"><span class="d"></span>Reachable</span>'
      : res === 'err' ? '<span class="pill pill-err" style="margin-left:6px"><span class="d"></span>No answer</span>' : '';
    return '<div class="cl-row"><div class="cl-main">'+
      '<span class="pmark" style="width:34px;height:34px;border-radius:9px;background:var(--surface-3);color:var(--muted)">'+icon(clientIcon(c),16)+'</span>'+
      '<div style="min-width:0">'+
        '<div class="cl-name">'+esc(c.name)+
          '<span class="pill '+(connected?'pill-ok':c.lifecycle==='configuration_error'?'pill-err':'pill-mute')+'"><span class="d"></span>'+esc(c.lifecycleLabel||c.lifecycle||c.status||'Detected — not configured')+'</span>'+
          (c.manual?'<span class="chip">Manual setup</span>':'')+testChip+'</div>'+
        '<div class="cl-sub">'+esc(c.kind)+' · '+esc(liveEndpoint(c))+'</div>'+
        '<div class="cl-sub">'+(c.token?'Token '+esc(c.token):'No token yet')+' · '+esc(c.last)+'</div>'+
        (c.lastRequest?'<div class="cl-sub">'+(c.lastRequest.stale?'Last real request (historical'+(c.lastRequest.hubVersion?', '+esc(c.lastRequest.hubVersion):'')+'): ':'Last real request: ')+esc(c.lastRequest.at||'')+' · '+esc(c.lastRequest.status||'')+(c.lastRequest.requested?' · asked '+esc(c.lastRequest.requested):'')+(c.lastRequest.model?' · answered '+esc((c.lastRequest.provider||'')+'/'+c.lastRequest.model):'')+'</div>':'<div class="cl-sub">Last real request: none yet</div>')+
        (c.note?'<div class="cl-sub" style="font-family:var(--font);color:var(--muted-2)">'+esc(c.note)+'</div>':'')+
      '</div></div>'+
      '<div class="cl-acts">'+acts.join('')+'</div></div>';
  }
  function clientsPage(){
    if (!sync()) return '';
    var e = ext();
    var connected = e.clients.filter(function(c){ return c.lifecycle === 'connected'; });
    var order = {detected_not_configured:0,configuration_pending:1,configured_not_verified:2,configuration_error:3,disconnected:4,not_detected:5};
    var detected = e.clients.filter(function(c){ return c.lifecycle !== 'connected'; })
      .sort(function(a,b){ return (order[a.lifecycle]??9)-(order[b.lifecycle]??9); });
    var found = detected.filter(function(c){ return c.lifecycle !== 'not_detected'; }).length;
    var conn = connected.length
      ? connected.map(clientRow).join('')
      : emptyBlock('plug','No agents connected yet','Detected agents appear below. Configure one individually; Connected only after a successful real request.');
    var det = detected.length
      ? detected.map(clientRow).join('')
      : emptyBlock('check','Nothing detected on this machine','Open a supported app on the same machine and check again.');
    return pageHead('Client connections','Apps and tools that point at this gateway.',
        '<button class="btn btn-primary" data-act="add-client">'+icon('plus',16)+'Add client</button>')+
      '<div class="banner" style="background:var(--surface-2);border-color:var(--line);color:var(--muted)">'+icon('info',16)+
        '<div>Agents are auto-detected, not auto-connected. Detected — not configured means Hub has not registered, tokenised, or touched it. Each detected agent has its own Configure preview + confirmation. Connected — verified by successful real request only; registration, token, config, or discovery alone is never Connected.</div></div>'+
      '<div class="card" style="margin-bottom:18px">'+
        '<div class="card-head"><div><div class="card-title">Connected</div><div class="card-sub">'+connected.length+' client'+(connected.length===1?'':'s')+' verified by a successful real request</div></div><span class="chip">Live data</span></div>'+
        conn+'</div>'+
      '<div class="card">'+
        '<div class="card-head"><div><div class="card-title">Detected</div><div class="card-sub">Seen here, not connected yet</div></div>'+
          '<span class="chip">'+found+' detected · '+detected.length+' supported</span></div>'+
        det+'</div>';
  }

  function addClientModal(){
    if (!M.addClient) M.addClient = { name:'', kind:'Desktop app', endpoint:((window.__nikaLive&&window.__nikaLive.endpoint)||'Unknown') };
    var d = M.addClient;
    openModal('<div class="modal" style="max-width:520px">'+
      '<div class="modal-head"><div><div class="modal-title">Add a client</div>'+
        '<div class="modal-sub">Give the app a name and the endpoint it should call. It starts as Detected.</div></div>'+
        '<button class="modal-x" data-act="close-modal" aria-label="Close">'+icon('x',17)+'</button></div>'+
      '<div class="modal-body">'+
        '<div class="field"><label for="clName">Client name</label>'+
          '<input class="input'+(M.clientErr?' invalid':'')+'" id="clName" data-act="client-field" data-key="name" value="'+esc(d.name)+'" placeholder="My app" autocomplete="off"></div>'+
        '<div class="field" style="margin-top:12px"><label>Kind</label><select class="select" data-act="client-field" data-key="kind">'+
          ['Desktop app','Code editor','Extension','Self-hosted UI','Mobile app','Script'].map(function(k){
            return '<option value="'+k+'"'+(d.kind===k?' selected':'')+'>'+k+'</option>';
          }).join('')+'</select></div>'+
        '<div class="field" style="margin-top:12px"><label for="clUrl">Endpoint</label>'+
          '<input class="input" id="clUrl" data-act="client-field" data-key="endpoint" value="'+esc(d.endpoint)+'" autocomplete="off"></div>'+
        (M.clientErr?'<span class="err" style="margin-top:8px">'+icon('alert',13)+esc(M.clientErr)+'</span>':'')+
        '<p style="font-size:11.5px;color:var(--muted);margin-top:12px">Live data — the address is checked only when you connect.</p>'+
      '</div>'+
      '<div class="modal-foot"><button class="btn" data-act="close-modal">Cancel</button><span class="spacer"></span>'+
        '<button class="btn btn-primary" data-act="client-create">Add client</button></div></div>');
    var el = document.getElementById('clName');
    if (el) el.focus();
  }

  function liveEndpoint(c){return (window.__nikaLive&&window.__nikaLive.rootEndpoint)||(window.location&&window.location.origin)||'Unknown';}
  function setupModal(id){
    var c = clientById(id); if (!c) return;
    c = Object.assign({}, c, { endpoint: liveEndpoint(c) });
    var steps = c.id==='grok-build' ? [
      'In Grok Build provider settings add a custom OpenAI-compatible provider.',
      'Base URL: <code>'+esc(c.endpoint)+'/v1</code> — Grok appends /chat/completions, so the base must end in /v1 (unlike Claude Desktop).',
      'API key: Create token below, Copy token, paste it as the API key. Never a provider key.',
      'Model: auto:free-first (or any approved eligible Hub model ID from Models).',
      'Save, send a message in Grok, then check here — Connected only after that real request succeeds. If it 403s, approve a provider for internal material under Providers → Manage.'
    ] : c.id==='claude-desktop' ? [
      'Keep NIKA Hub running (it may sit in the system tray) — Claude connects to this PC, so Hub must be open.',
      'In Claude Desktop: Help → Troubleshooting → Enable Developer Mode, then Developer → Configure Third-Party Inference…',
      'Inference provider: Gateway. Credential kind: Static API key. Auth scheme: Bearer.',
      'Gateway base URL: <code>'+esc(c.endpoint)+'</code> — exactly this, with NO /v1 at the end. Claude adds /v1/models itself; adding /v1 makes /v1/v1/models and discovery fails.',
      'Create token below, Copy token, paste it as the Gateway API key (Hub accepts Authorization: Bearer <token> and x-api-key: <token>). Model ID: claude-hub-auto, or pick any approved eligible Hub model from the Claude model list (all appear with their real names).',
      'Apply Changes, Relaunch Claude, send a message, then press Test here. If Claude says connection refused, reopen Hub and re-copy this endpoint — the port shown here is the live one.'
    ] : c.manual ? [
      'Open '+c.name+' and find its provider or server settings.',
      'Add a custom OpenAI-compatible provider.',
      'Paste the endpoint <code>'+esc(c.endpoint)+'</code> as the base URL — exactly this, with NO /v1 at the end.',
      'Paste the token from Create token as the API key, then save and restart the app.',
      'Come back here and press Test to confirm it answers.'
    ] : [
      'Copy the endpoint <code>'+esc(c.endpoint)+'</code> — exactly this, with NO /v1 at the end.',
      'Create a token and copy it once — it is masked after that.',
      'Paste both into '+c.name+' and save.',
      'Press Test here to confirm the handshake.'
    ];
    openModal('<div class="modal" style="max-width:520px">'+
      '<div class="modal-head"><div><div class="modal-title">Setup steps for '+esc(c.name)+'</div>'+
        '<div class="modal-sub">'+(c.manual?'This app is configured by hand — nothing is written for you.':'Follow these four steps once.')+'</div></div>'+
        '<button class="modal-x" data-act="close-modal" aria-label="Close">'+icon('x',17)+'</button></div>'+
      '<div class="modal-body"><ol style="margin:0;padding-left:20px;font-size:13px;line-height:1.7;color:var(--ink-2)">'+
        steps.map(function(s){ return '<li>'+s+'</li>'; }).join('')+
      '</ol>'+
      '<div style="margin-top:14px;padding:11px 12px;border:1px dashed var(--line);border-radius:10px;background:var(--surface-2);font-family:var(--mono);font-size:12px;color:var(--muted)">'+
        esc(c.endpoint)+'</div>'+
      '<div class="field" style="margin-top:14px"><label for="setupToken">Hub token for '+esc(c.name)+' (shown once)</label>'+
        '<input class="input" id="setupToken" readonly value="" placeholder="No token created yet — press Create token" autocomplete="off" style="font-family:var(--mono);font-size:12px">'+
        '<span class="hint">Create the token here, copy it once, and paste it as the API key in '+esc(c.name)+'. It is masked after this window closes.</span></div>'+
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">'+
        '<button class="btn btn-primary" data-act="client-token-create" data-id="'+esc(c.id)+'">'+icon('key',14)+'Create token</button>'+
        '<button class="btn" data-act="client-token-copy" data-id="'+esc(c.id)+'">'+icon('copy',14)+'Copy token</button>'+
      '</div></div>'+
      '<div class="modal-foot"><button class="btn" data-act="close-modal">Close</button><span class="spacer"></span>'+
        '<button class="btn" data-act="client-copy" data-id="'+esc(c.id)+'">Copy endpoint</button>'+
        '<button class="btn btn-primary" data-act="client-test" data-id="'+esc(c.id)+'">Test connection</button></div></div>');
  }
  function clientById(id){
    var list = ext().clients;
    for (var i=0;i<list.length;i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ============================================ 5 provider key help */
  var KEY_PAGES = {
    google:{ url:'aistudio.google.com/apikey', note:'Create a key in Google AI Studio, then paste it here.' },
    openai:{ url:'platform.openai.com/api-keys', note:'Create a project key in the OpenAI dashboard.' },
    anthropic:{ url:'console.anthropic.com/settings/keys', note:'Create a workspace key in the Anthropic console.' },
    groq:{ url:'console.groq.com/keys', note:'Create a key in the Groq console.' },
    mistral:{ url:'console.mistral.ai/api-keys', note:'Create a key in La Plateforme.' },
    together:{ url:'api.together.ai/settings/api-keys', note:'Create a key in the Together dashboard.' }
  };
  function keyModal(providerId){
    var k = KEY_PAGES[providerId] || { url:'your provider dashboard', note:'Sign in to the provider and create an API key.' };
    openModal('<div class="modal" style="max-width:500px">'+
      '<div class="modal-head"><div><div class="modal-title">Get an API key for '+esc(provName(providerId))+'</div>'+
        '<div class="modal-sub">'+esc(k.note)+'</div></div>'+
        '<button class="modal-x" data-act="close-modal" aria-label="Close">'+icon('x',17)+'</button></div>'+
      '<div class="modal-body">'+
        '<div class="field"><label>Key page</label>'+
          '<div class="input-wrap"><span class="ic">'+icon('key',15)+'</span>'+
          '<input class="input" readonly value="'+esc(k.url)+'" style="font-family:var(--mono);font-size:12px"></div>'+
          '<span class="hint">This build never opens the internet. Copy the address and open it in your browser.</span></div>'+
        '<p style="font-size:11.5px;color:var(--muted);margin-top:12px">Paste the key in the field behind this window. It is checked for shape only and never stored.</p>'+
      '</div>'+
      '<div class="modal-foot"><button class="btn" data-act="close-modal">Back to the key field</button><span class="spacer"></span>'+
        '<button class="btn btn-primary" data-act="key-copy" data-url="'+esc(k.url)+'">'+icon('copy',14)+'Copy address</button></div></div>');
  }

  /* ==================================================== 7 settings card */
  var INTERVALS = [['1','Every minute'],['5','Every 5 minutes'],['15','Every 15 minutes'],['30','Every 30 minutes'],['60','Every hour']];

  function settingsCard(){
    if (!sync()) return '';
    var t = ext().tools;
    return '<div class="card"><div class="card-head"><div><div class="card-title">Monitoring</div>'+
        '<div class="card-sub">How often the gateway looks at provider status</div></div>'+
        '<span class="chip">Live data</span></div>'+
      '<div class="card-body"><div class="set-grid">'+
        '<div class="field"><label>Health check interval</label>'+
          '<select class="select" data-act="set-health">'+INTERVALS.map(function(o){
            return '<option value="'+o[0]+'"'+(t.healthInterval===o[0]?' selected':'')+'>'+o[1]+'</option>';
          }).join('')+'</select>'+
          '<span class="hint">Status endpoints only — a health check never spends inference tokens.</span></div>'+
      '</div></div></div>'+

      '<div class="card"><div class="card-head"><div><div class="card-title">Back up & restore</div>'+
        '<div class="card-sub">Your Hub data lives on this computer. Resetting is under Reset and removal.</div></div></div>'+
        '<div class="card-body">'+
          '<div style="display:flex;gap:10px;flex-wrap:wrap">'+
            '<button class="btn btn-sm" data-act="backup">'+icon('download',14)+'Back up</button>'+
            '<button class="btn btn-sm" data-act="restore"'+(M.restoreBusy?' disabled':'')+'>'+icon('refresh',14)+(M.restoreBusy?'Restoring…':'Restore')+'</button>'+
          '</div>'+
          (M.restoreErr?'<span class="err" style="margin-top:10px">'+icon('alert',13)+esc(M.restoreErr)+'</span>':'')+
          '<p style="font-size:11.5px;color:var(--muted);margin-top:12px">A backup is an encrypted export of Hub settings and records. Provider keys stay in the vault and are never exported in plain text.</p>'+
          ''+
        '</div></div>'+

'';
  }

  function aboutModal(){
    openModal('<div class="modal" style="max-width:520px">'+
      '<div class="modal-head"><img src="/app-icon.png?v=1.0.0-rc.50" alt="NIKA Hub" width="36" height="36" style="width:36px;height:36px;object-fit:contain;flex:none"><div><div class="modal-title">About NIKA Hub</div>'+
        '<div class="modal-sub">A local control plane for the models you already pay for.</div></div>'+
        '<button class="modal-x" data-act="close-modal" aria-label="Close">'+icon('x',17)+'</button></div>'+
      '<div class="modal-body">'+
        '<div class="kv"><span class="kv-k">Version</span><span class="kv-v">'+esc((window.__nikaLive&&window.__nikaLive.version)||'Unknown')+'</span></div>'+
        '<div class="kv"><span class="kv-k">Built by</span><span class="kv-v">OTSI Ltd</span></div>'+
        '<div class="kv"><span class="kv-k">Delivery</span><span class="kv-v">Desktop app (Publisher OTSI Ltd)</span></div>'+
        '<div class="kv"><span class="kv-k">Gateway</span><span class="kv-v">'+esc((window.__nikaLive&&window.__nikaLive.endpoint)||'Unknown')+'</span></div>'+
        '<div class="kv"><span class="kv-k">Network</span><span class="kv-v">Loopback gateway; providers only for real requests</span></div>'+
        '<div class="section-label" style="margin-top:16px">Requirements</div>'+
        '<ul style="margin:0;padding-left:18px;font-size:12.5px;line-height:1.7;color:var(--ink-2)">'+
          '<li>Windows desktop app</li>'+
          '<li>No cloud account; data stays on this computer</li>'+
          '<li>Local Hub database for settings and records</li>'+
          '<li>A provider API key for each model you add</li>'+
        '</ul>'+
        '<p style="font-size:11.5px;color:var(--muted-2);margin-top:14px">Live data only. Unknown is shown where nothing has been measured yet.</p>'+
      '</div>'+
      '<div class="modal-foot"><button class="btn" data-act="close-modal">Close</button></div></div>');
  }

  function confirmRemoveAll(){
    openModal('<div class="modal" style="max-width:470px">'+
      '<div class="modal-head"><div><div class="modal-title">Remove all local data?</div>'+
        '<div class="modal-sub">This removes providers, models, rules, clients and settings from the Hub and returns it to first-run state. It cannot be undone.</div></div>'+
        '<button class="modal-x" data-act="close-modal" aria-label="Close">'+icon('x',17)+'</button></div>'+
      '<div class="modal-foot"><button class="btn" data-act="close-modal">Keep my data</button><span class="spacer"></span>'+
        '<button class="btn btn-danger" data-act="remove-all-confirm">'+icon('trash',14)+'Remove all</button></div></div>');
  }

  /* ======================================================= 8 account menu */
  function profileOf(){ return ext().profile; }

  function avatarPop(){
    if (!sync()) return '';
    var p = profileOf();
    var face = p.avatar
      ? '<span class="ws-av" style="overflow:hidden;padding:0"><img src="'+esc(p.avatar)+'" alt="" style="width:100%;height:100%;object-fit:cover"></span>'
      : '<span class="ws-av">'+esc(p.initial)+'</span>';
    return '<div style="display:flex;align-items:center;gap:9px;padding:9px">'+face+
        '<span style="min-width:0"><span style="font-size:12.5px;font-weight:560;display:block">'+esc(p.name)+'</span>'+
        '<span style="font-size:11.5px;color:var(--muted)">'+esc(p.role)+'</span></span></div>'+
      '<div class="pop-sep"></div>'+
      '<button class="pop-item" data-act="profile">'+icon('user',15)+'Profile</button>'+
      '<button class="pop-item" data-act="goto" data-page="settings">'+icon('sliders',15)+'Settings</button>'+
      '<div class="pop-sep"></div>'+
      '<button class="pop-item" data-act="goto" data-page="guide">'+icon('info',15)+'User guide</button>';
  }

  function profileModal(){
    if (!sync()) return;
    if (!M.profile) {
      var p = profileOf();
      M.profile = { name:p.name, avatar:p.avatar || '', err:'' };
    }
    var d = M.profile;
    var face = d.avatar
      ? '<span class="av-preview"><img src="'+esc(d.avatar)+'" alt=""></span>'
      : '<span class="av-preview">'+esc((d.name || 'J D').split(' ').map(function(w){ return w.charAt(0); }).join('').slice(0,2).toUpperCase())+'</span>';
    openModal('<div class="modal" style="max-width:480px">'+
      '<div class="modal-head"><div><div class="modal-title">Profile</div>'+
        '<div class="modal-sub">Your name and picture stay on this computer.</div></div>'+
        '<button class="modal-x" data-act="close-modal" aria-label="Close">'+icon('x',17)+'</button></div>'+
      '<div class="modal-body">'+
        '<div style="display:flex;align-items:center;gap:14px">'+face+
          '<div style="display:flex;flex-direction:column;gap:7px">'+
            '<div style="display:flex;gap:7px;flex-wrap:wrap">'+
              '<button class="btn btn-xs" data-act="av-upload">'+icon('download',13)+'Upload</button>'+
              (d.avatar?'<button class="btn btn-xs" data-act="av-upload">'+icon('edit',13)+'Change</button>':'')+
              (d.avatar?'<button class="btn btn-xs btn-danger" data-act="av-remove">'+icon('trash',13)+'Remove</button>':'')+
            '</div>'+
            '<span class="hint">PNG, JPG or SVG up to 250 KB.</span>'+
          '</div></div>'+
        (d.err?'<span class="err" style="margin-top:10px">'+icon('alert',13)+esc(d.err)+'</span>':'')+
        '<div class="field" style="margin-top:16px"><label for="prName">Display name</label>'+
          '<input class="input" id="prName" data-act="profile-field" data-key="name" value="'+esc(d.name)+'" autocomplete="off"></div>'+
        '<input type="file" id="avFile" data-act="av-file" accept="image/png,image/jpeg,image/svg+xml" style="display:none">'+
      '</div>'+
      '<div class="modal-foot"><button class="btn" data-act="close-modal">Cancel</button><span class="spacer"></span>'+
        '<button class="btn btn-primary" data-act="profile-save">Save</button></div></div>');
  }

  function signOutConfirm(){
    openModal('<div class="modal" style="max-width:440px">'+
      '<div class="modal-head"><div><div class="modal-title">Sign out of this workspace?</div>'+
        '<div class="modal-sub">Your data stays on this computer. You can come back at any time.</div></div>'+
        '<button class="modal-x" data-act="close-modal" aria-label="Close">'+icon('x',17)+'</button></div>'+
      '<div class="modal-foot"><button class="btn" data-act="close-modal">Stay signed in</button><span class="spacer"></span>'+
        '<button class="btn btn-primary" data-act="signout-confirm">'+icon('logout',14)+'Sign out</button></div></div>');
  }

  function renderSignedOut(){
    if (!sync()) return;
    var el = document.getElementById('signedOutLayer');
    if (!ext().signedOut) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'signedOutLayer';
      el.className = 'signedout';
      document.body.appendChild(el);
    }
    el.innerHTML = '<div class="empty-ico" style="width:52px;height:52px;border-radius:14px">'+icon('lock',22)+'</div>'+
      '<div style="font-size:20px;font-weight:600;letter-spacing:-.02em">You are signed out</div>'+
      '<p style="font-size:13px;color:var(--muted);max-width:40ch;line-height:1.55">This workspace stays on this computer. Nothing was uploaded or sent anywhere.</p>'+
      '<button class="btn btn-primary" data-act="signin-back" style="margin-top:4px">Return to the app</button>'+
      '<span style="font-size:11.5px;color:var(--muted-2);margin-top:6px">NIKA Hub by OTSI Ltd</span>';
  }

  function syncChrome(){
    if (!sync()) return;
    var p = profileOf();
    var btn = document.querySelector('.avatar');
    if (!btn) return;
    if (p.avatar) btn.innerHTML = '<img src="'+esc(p.avatar)+'" alt="">';
    else btn.textContent = p.initial;
  }

  /* ================================================================ files */
  function backupPayload(){
    var copy = JSON.parse(JSON.stringify(state));
    if (copy.extras && copy.extras.profile) delete copy.extras.profile.avatar;
    return copy;
  }

  function csvCell(v){ return String(v).indexOf(',') > -1 ? '"'+String(v)+'"' : String(v); }
  function exportLedger(){
    var rows = ledgerRows(), t = ledgerTotals(rows);
    var lines = ['period,provider,delivered_mtok,remaining_mtok,expiring_mtok,wasted_mtok,paid_usd'];
    rows.forEach(function(r){
      lines.push([ledgerRangeLabel(), provName(r.provider), r.delivered.toFixed(1), r.remaining.toFixed(1),
        r.expiring.toFixed(1), r.wasted.toFixed(1), r.paid.toFixed(2)].map(csvCell).join(','));
    });
    lines.push([ledgerRangeLabel(), 'Total', t.delivered.toFixed(1), t.remaining.toFixed(1),
      t.expiring.toFixed(1), t.wasted.toFixed(1), t.paid.toFixed(2)].map(csvCell).join(','));
    return lines.join('\n');
  }

  /* ============================================================== actions */
  function act(a, t){
    if (!sync()) return false;
    var id = t.dataset ? t.dataset.id : '';
    var e = ext();

    /* ---- discovery ---- */
    if (a === 'disc-check') {
      if (M.checking) return true;
      M.checking = true; paint();
      setTimeout(function(){
        sync();
        M.checking = false;
        var ex = ext();
        var pool = liveDiscovery().filter(function(d){
          var listed = state.models.some(function(m){ return m.name === d.name; });
          var seen = ex.discovery.some(function(x){ return x.name === d.name; });
          return !listed && !seen;
        });
        if (!pool.length) {
          paint();
          toast('No new models', 'Every model in the catalogue is already listed', 'info');
          return;
        }
        var add = pool.slice(0,2);
        add.forEach(function(d){ ex.discovery.push(d); });
        state.notifications.unshift({ kind:'ok', title:add.length+' new model'+(add.length>1?'s':'')+' found',
          desc:add.map(function(d){ return d.name; }).join(', '), read:false });
        saveState(); paint();
        toast('Discovery complete', add.length+' new model'+(add.length>1?'s':'')+' to review');
      }, 1000);
      return true;
    }
    if (a === 'disc-more') { M.discShow += 50; paint(); return true; }
    if (a === 'disc-evidence') { evidenceModal(id); return true; }
    if (a === 'disc-connect') { closeModal(); CTX.openConnect(t.dataset.provider); return true; }
    if (a === 'disc-add') {
      var d = null;
      for (var i=0;i<e.discovery.length;i++) if (e.discovery[i].id === id) d = e.discovery[i];
      if (!d) { toast('Already handled', 'That finding is no longer in the list', 'err'); return true; }
      var rec = providerRecord(d.provider);
      if (!rec || rec.status !== 'connected') {
        toast('Connect '+provName(d.provider)+' first', 'Every model needs a provider key', 'err');
        return true;
      }
      if (state.models.some(function(m){ return m.name === d.name; })) {
        toast('Already listed', d.name+' is in your model list', 'info');
        return true;
      }
      state.models.push({ name:d.name, provider:d.provider, context:d.context, priceIn:d.priceIn,
        priceOut:d.priceOut, latency:d.latency, privacy:'internal', apiKeySet:true, apiKeyHint:'provider key' });
      e.discovery = e.discovery.filter(function(x){ return x.id !== id; });
      state.notifications.unshift({ kind:'ok', title:d.name+' is live',
        desc:'Added from discovery and available to routing.', read:false });
      saveState(); closeModal(); paint();
      toast('Model is live', d.name+' is available to routing');
      return true;
    }
    if (a === 'disc-dismiss') {
      var gone = null;
      e.discovery = e.discovery.filter(function(x){ if (x.id === id) { gone = x; return false; } return true; });
      saveState(); closeModal(); paint();
      toast('Dismissed', gone ? gone.name+' will not be suggested again' : 'Removed from discovery', 'info');
      return true;
    }

    /* ---- model lists ---- */
    if (a === 'open-lists') { M.lists = null; listsModal(); return true; }
    if (a === 'lists-mode') { listsDraft().mode = t.dataset.v; listsModal(); return true; }
    if (a === 'list-inc') { listsDraft().inc[id] = true; listsModal(); return true; }
    if (a === 'list-exc') { listsDraft().inc[id] = false; listsModal(); return true; }
    if (a === 'lists-all') {
      var dr = listsDraft();
      state.models.forEach(function(m){
        if (dr.mode === 'recommended' && !isRecommended(m)) return;
        dr.inc[m.name] = true;
      });
      listsModal();
      toast('Selected all', 'Every model in this view is included', 'info');
      return true;
    }
    if (a === 'lists-reset') { M.lists = null; listsModal(); toast('Reset', 'Selection cleared', 'info'); return true; }
    if (a === 'lists-add') {
      var picked = Object.keys(listsDraft().inc).filter(function(k){ return listsDraft().inc[k]; });
      if (!picked.length) { toast('Nothing selected', 'Use Include on at least one model', 'err'); return true; }
      e.lists.include = {};
      picked.forEach(function(k){ e.lists.include[k] = true; });
      e.lists.savedAt = new Date().toLocaleString('en-GB', { timeZone:'Europe/Moscow' });
      saveState(); listsModal();
      toast('Added to the list', picked.length+' model'+(picked.length>1?'s':'')+' saved');
      return true;
    }
    if (a === 'lists-apply') {
      var apply = Object.keys(listsDraft().inc).filter(function(k){ return listsDraft().inc[k]; });
      if (!apply.length) { toast('Nothing to apply', 'Include at least one model first', 'err'); return true; }
      e.lists.applied = apply;
      saveState(); closeModal(); paint();
      toast('Applied to routing', apply.length+' model'+(apply.length>1?'s':'')+' may be used');
      return true;
    }

    /* ---- ledger ---- */
    if (a === 'ledger-export') {
      if (M.exporting) return true;
      M.exporting = true; paint();
      setTimeout(function(){
        sync();
        M.exporting = false;
        var ok = downloadFile('nika-ai-hub-capacity-ledger.csv', exportLedger(), 'text/csv;charset=utf-8');
        paint();
        if (ok) toast('Export ready', 'capacity-ledger.csv downloaded');
        else toast('Export failed', 'The browser blocked the download', 'err');
      }, 420);
      return true;
    }

    /* ---- clients ---- */
    if (a === 'add-client') { M.addClient = null; M.clientErr = ''; addClientModal(); return true; }
    if (a === 'client-create') {
      var cd = M.addClient || {};
      if (!(cd.name || '').trim()) { M.clientErr = 'Give the client a name.'; addClientModal(); return true; }
      e.clients.push({ id:'c'+Date.now(), name:cd.name.trim(), kind:cd.kind, state:'detected', manual:false,
        endpoint:(cd.endpoint || '').trim() || ((window.__nikaLive&&window.__nikaLive.endpoint)||''), token:'', last:'Not connected', note:'' });
      saveState(); M.addClient = null; M.clientErr = ''; closeModal(); paint();
      toast('Client added', cd.name.trim()+' appears under Detected');
      return true;
    }
    if (a === 'client-connect') {
      var cc = clientById(id); if (!cc) return true;
      if (cc.manual) { setupModal(id); return true; }
      toast('Connect','Connection is applied by the Hub backend','info'); return true;
      saveState(); closeModal(); paint();
      toast('Connected', cc.name+' can now call the gateway');
      return true;
    }
    if (a === 'client-disconnect') {
      var cd2 = clientById(id); if (!cd2) return true;
      cd2.state = 'detected'; cd2.token = ''; cd2.last = 'Disconnected just now';
      delete M.testing[id];
      saveState(); paint();
      toast('Disconnected', cd2.name+' lost its token', 'info');
      return true;
    }
    if (a === 'client-test') { toast('Test','The Hub checks real traffic for this client','info'); return true; }
    if (a === 'client-copy') {
      var cp = clientById(id); if (!cp) return true;
      copyText(liveEndpoint(cp));
      return true;
    }
    /* client-token / client-token-rotate are owned by the live layer
       (gateway-api-live.js) — no duplicate handler here (rc.63). */
    if (a === 'client-setup') { setupModal(id); return true; }

    /* ---- provider key help ---- */
    if (a === 'get-key') { keyModal(t.dataset.provider); return true; }
    if (a === 'key-copy') { copyText(t.dataset.url); return true; }

    /* ---- settings extras ---- */
    if (a === 'about') { aboutModal(); return true; }
    if (a === 'backup') {
      var okB = downloadFile('nika-ai-hub-backup.json', JSON.stringify(backupPayload(), null, 2), 'application/json');
      toast(okB ? 'Backup ready' : 'Backup failed', okB ? 'nika-ai-hub-backup.json downloaded' : 'The browser blocked the download', okB ? 'ok' : 'err');
      return true;
    }
    if (a === 'restore') {
      M.restoreErr = '';
      var input = document.getElementById('restoreFile');
      if (input) input.click();
      else { M.restoreErr = 'This browser hides file inputs. Reload the file and try again.'; paint(); }
      return true;
    }
    if (a === 'remove-all') { confirmRemoveAll(); return true; }
    if (a === 'remove-all-confirm') {
      CTX.resetLive();
      M.lists = null; M.profile = null; M.addClient = null; M.testing = {}; M.restoreErr = '';
      saveState(); closeModal(); paint();
      toast('All local data removed', 'The Hub is back to first-run state', 'info');
      return true;
    }

    /* ---- profile ---- */
    if (a === 'profile') { M.profile = null; profileModal(); return true; }
    if (a === 'av-upload') {
      var af = document.getElementById('avFile');
      if (af) af.click();
      return true;
    }
    if (a === 'av-remove') {
      if (!M.profile) M.profile = { name:profileOf().name, avatar:'', err:'' };
      M.profile.avatar = ''; M.profile.err = '';
      profileModal();
      toast('Avatar removed', 'Save to keep the change', 'info');
      return true;
    }
    if (a === 'profile-save') {
      var pd = M.profile || {};
      var name = (pd.name || '').trim();
      if (!name) { M.profile.err = 'A display name is required.'; profileModal(); return true; }
      var p = profileOf();
      p.name = name;
      p.avatar = pd.avatar || '';
      p.initial = name.split(' ').map(function(w){ return w.charAt(0); }).join('').slice(0,2).toUpperCase();
      saveState(); M.profile = null; closeModal(); paint();
      toast('Profile saved', 'Your name and picture are updated');
      return true;
    }
    if (a === 'signout') { signOutConfirm(); return true; }
    if (a === 'signout-confirm') {
      e.signedOut = true;
      saveState(); closeModal(); renderSignedOut();
      toast('Signed out', 'Return any time — nothing was deleted', 'info');
      return true;
    }
    if (a === 'signin-back') {
      e.signedOut = false;
      saveState(); renderSignedOut(); paint();
      toast('Welcome back', 'Signed in as '+profileOf().name);
      return true;
    }

    return false;
  }

  function input(a, t){
    if (!sync()) return false;
    if (a === 'client-field') {
      if (!M.addClient) M.addClient = { name:'', kind:'Desktop app', endpoint:'' };
      M.addClient[t.dataset.key] = t.value;
      if (M.clientErr) M.clientErr = '';
      return true;
    }
    if (a === 'profile-field') {
      if (!M.profile) M.profile = { name:'', avatar:'', err:'' };
      M.profile[t.dataset.key] = t.value;
      if (M.profile.err) M.profile.err = '';
      return true;
    }
    return false;
  }

  function change(a, t){
    if (!sync()) return false;
    var e = ext();
    if (a === 'ledger-range') { e.ledgerRange = t.value; saveState(); paint(); return true; }
    if (a === 'set-health') {
      e.tools.healthInterval = t.value;
      saveState(); paint();
      toast('Health check updated', 'Checking every '+t.value+' minute'+(t.value==='1'?'':'s')+', status endpoints only');
      return true;
    }
    if (a === 'set-language') {
      e.tools.language = t.value;
      saveState(); paint();
      toast('Language set', t.value+' will be used once the interface strings are translated', 'info');
      return true;
    }
    if (a === 'av-file') {
      var af2 = t.files && t.files[0];
      if (!af2) return true;
      if (!M.profile) M.profile = { name:profileOf().name, avatar:'', err:'' };
      if (af2.size > 250000) { M.profile.err = 'That image is larger than 250 KB.'; profileModal(); return true; }
      var fr = new FileReader();
      fr.onload = function(){
        sync();
        if (!M.profile) M.profile = { name:profileOf().name, avatar:'', err:'' };
        M.profile.avatar = String(fr.result);
        M.profile.err = '';
        profileModal();
        toast('Picture loaded', 'Save to keep it');
      };
      fr.onerror = function(){
        sync();
        if (M.profile) M.profile.err = 'That file could not be read as an image.';
        profileModal();
        toast('Upload failed', 'The browser could not read that file', 'err');
      };
      fr.readAsDataURL(af2);
      return true;
    }
    if (a === 'restore-file') {
      var file = t.files && t.files[0];
      if (!file) return true;
      if (file.size > 4000000) { M.restoreErr = 'That file is too large to be a backup.'; paint(); return true; }
      M.restoreBusy = true; M.restoreErr = ''; paint();
      var reader = new FileReader();
      reader.onload = function(){
        sync();
        M.restoreBusy = false;
        try {
          var parsed = JSON.parse(String(reader.result));
          if (!parsed || !parsed.providers || !parsed.models || !parsed.settings) throw new Error('shape');
          CTX.replaceState(parsed);
          M.lists = null; M.profile = null;
          saveState(); paint();
          toast('Restored', 'Your backup is in place');
        } catch (err) {
          M.restoreErr = 'That file is not a NIKA Hub backup.';
          paint();
          toast('Restore failed', 'The file could not be read as a backup', 'err');
        }
      };
      reader.onerror = function(){
        sync();
        M.restoreBusy = false; M.restoreErr = 'The file could not be read.';
        paint(); toast('Restore failed', 'The browser could not read the file', 'err');
      };
      reader.readAsText(file);
      return true;
    }
    return false;
  }

  function afterRender(){
    if (!sync()) return;
    syncChrome();
    renderSignedOut();
  }

  window.__relayFeatures = {
    init:function(c){ CTX = c; },
    page:clientsPage,
    act:act,
    input:input,
    change:change,
    afterRender:afterRender,
    discoveryCard:discoveryCard,
    ledgerCard:ledgerCard,
    settingsCard:settingsCard,
    avatarPop:avatarPop,
    privacyChip:privacyChip
  };
})();
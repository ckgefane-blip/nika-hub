/* User guide + tutorial mode + About page. */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function live(){return window.__nikaLive||{};}
function endpoint(){return live().rootEndpoint||location.origin;}
var STEPS=[
 ['overview','1. Overview','Start here. Healthy, Limited (some providers rate-limited but Auto still has healthy routes), or Degraded (no healthy eligible route). Counts add up: healthy + rate limited + failed + not verified + not connected = connected providers.'],
 ['providers','2. Providers','Providers are auto-detected, not auto-connected. Use each provider\u2019s Connect control: Get API key (official page), paste key in the Hub only, verification runs, models roll out on the same page, Add. Configured is not Connected; Connected means credentials verified. Manage shows data terms: internal material only goes to providers YOU approve there.'],
 ['models','3. Models','Only models you Add/approve can answer. New discoveries wait for your approval. Include = prefer, Exclude = never in Auto, Default = normal.'],
 ['routing','4. Routing — how Auto chooses','Free first, then limited-time, then paid only if you enable it within your ceiling (default $0), then local. Inside a lane: quality, reliability, speed, headroom. Excluded/unapproved/rate-limited routes are skipped; failure moves to next eligible.'],
 ['clients','5. Client connections','Each app gets its own Hub token, never a provider key. Connected means a real request from that app succeeded; otherwise Configured — not working, with the last error.'],
 ['activity','6. Activity log','What was asked, which model answered, attempts and why others were rejected. Check here first when something fails.'],
 ['settings','7. Settings','Spending ceiling ($0 default), Brain on/off (optional, off unless you turn it on), updates, appearance, language.']];
function card(t,body){return '<div class="card" style="margin-bottom:14px"><div class="card-head"><div><div class="card-title">'+t+'</div></div></div><div class="card-body" style="font-size:13px;line-height:1.65">'+body+'</div></div>';}
function page(){
 var ep=endpoint(), b=live().brainEnabled;
 var h='<div class="page-head"><div><h1>User guide</h1><p class="page-sub">Navigate the Hub, connect Claude, how Auto picks a model.</p></div>'+
 '<div class="head-actions"><button class="btn btn-primary" data-act="guide-tour-start">Start tutorial</button></div></div>';
 h+=card('Start here — the 4 places you need most',
  '<b>Overview</b> = is it working? <b>Providers</b> = keys + data-terms approval. <b>Models</b> = what Auto may use. <b>Client connections</b> = Claude/Grok/Jael tokens.'+
  '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">'+STEPS.map(function(s){return '<button class="btn btn-sm" data-act="goto" data-page="'+s[0]+'">'+esc(s[1])+'</button>';}).join('')+'</div>');
 h+=card('Claude Desktop — exact setup',
  '<ol style="margin:0;padding-left:20px">'+
  '<li>Hub: <b>Client connections, Claude Desktop, Create token, Copy token</b>.</li>'+
  '<li>Claude Desktop: <b>Developer, Configure third-party inference</b>: provider <b>Gateway</b>, base URL <code>'+esc(ep)+'</code> (no <code>/v1</code>), Hub token as API key, bearer authentication.</li>'+
  '<li>Fully quit and reopen Claude Desktop. Pick <b>NIKA Hub Auto</b> and send a message.</li>'+
  '<li>Hub shows <b>Connected</b> only after that real message succeeds.</li></ol>'+
  '<p class="muted">Common 403 cause: no provider approved for data terms yet — Providers, Manage, Approve for internal (only providers you trust).</p>'+
  '<button class="btn btn-sm" data-act="goto" data-page="clients">Open Client connections</button>');
 h+=card('Grok Build — exact setup',
  'In <code>~/.grok/config.toml</code> (Windows <code>%USERPROFILE%\\.grok\\config.toml</code>): base URL <code>'+esc(ep)+'/v1</code>, Hub token as API key, model <code>auto:free-first</code>, api_backend <code>chat_completions</code>. Send a real message; Connected only after it succeeds.');
 h+=card('How NIKA Hub Auto selects a model — live queue',
  'Free first, then limited-time allowances, then paid only if you enable it, then local. Exact models are never substituted without permission.'+
  '<div id="guideQueue" style="margin-top:10px" class="muted">Loading live queue…</div>'+
  '<button class="btn btn-sm" data-act="guide-queue" style="margin-top:8px">Refresh live queue</button>');
 h+=card('Intelligence (Brain) — your choice, optional',
  'Brain watches, forecasts and repairs. It is <b>'+(b?'ON':'OFF')+'</b>. Off is default, nothing forced: guardrails, routing, failover and $0 ceiling always run.'+
  '<div style="margin-top:10px"><button class="btn btn-sm'+(b?'':' btn-primary')+'" data-act="guide-brain" data-enabled="'+(b?'0':'1')+'">'+(b?'Turn Brain off':'Turn Brain on')+'</button></div>');
 h+=card('When something fails',
  '<b>429</b> = limit hit; only that model cools, Auto uses another route. <b>403</b> = refused; Activity log shows Hub or provider and why. <b>Limited</b> = Auto still working. <b>Degraded</b> = no healthy eligible route.');
 setTimeout(loadQueue,50);
 return h;
}
function aboutPage(){
 var L=live();
 return '<div class="page-head"><div><h1>About</h1><p class="page-sub">NIKA Hub by OTSI Ltd.</p></div></div>'+
 card('NIKA Hub','<div style="display:flex;gap:14px;align-items:center"><img src="/app-icon.png" width="48" height="48" alt="NIKA Hub">'+
 '<div><b>Version</b> '+esc(L.version||'Unknown')+'<br><b>Publisher</b> OTSI Ltd<br><b>Gateway</b> '+esc(endpoint())+'</div></div>'+
 '<p>Private gateway for Jael and your other clients. Provider keys stay in the vault on this computer; clients get Hub tokens only. Paid use off by default ($0 ceiling). Brain optional, off unless you turn it on.</p>'+
 '<p class="muted">Live data only. Unknown where nothing measured yet.</p>'+
 '<button class="btn btn-sm" data-act="goto" data-page="guide">Open User guide</button>');
}
function loadQueue(){
 var el=document.getElementById('guideQueue'); if(!el) return;
 fetch('/api/routing/queue',{headers:{'x-nika-console-token':''}}).then(function(r){return r.json();}).then(function(d){
  var q=(d.hub2&&d.hub2.queue)||[];
  if(!q.length){el.innerHTML='No eligible Auto route right now. Approve provider terms and Add a model.';return;}
  el.innerHTML='<table class="tbl"><thead><tr><th>#</th><th>Model</th><th>Provider</th><th>Lane</th><th>Score</th><th>Terms</th></tr></thead><tbody>'+
   q.slice(0,10).map(function(x){return '<tr><td>'+x.rank+'</td><td>'+esc(x.model_id)+'</td><td>'+esc(x.provider)+'</td><td>'+esc(x.lane)+'</td><td>'+(x.score==null?'Unknown':Number(x.score).toFixed(3))+'</td><td>'+esc(x.terms)+'</td></tr>';}).join('')+'</tbody></table><p>Rank 1 answers first; on limit/failure Auto moves to rank 2.</p>';
 }).catch(function(e){el.textContent='Live queue unavailable: '+e.message;});
}
var tour=-1;
function showTour(){
 var old=document.getElementById('nikaTour'); if(old)old.remove();
 if(tour<0||tour>=STEPS.length){tour=-1;try{localStorage.removeItem('nika-tour');}catch(e){} return;}
 var s=STEPS[tour]; location.hash='#/'+s[0];
 var d=document.createElement('div'); d.id='nikaTour';
 d.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:9999;max-width:640px;width:calc(100% - 32px);background:var(--surface,#fff);color:var(--text,#111);border:1px solid var(--line,#ddd);border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.25);padding:16px 18px';
 d.innerHTML='<div style="font-weight:700;margin-bottom:6px">Tutorial '+(tour+1)+' of '+STEPS.length+' — '+esc(s[1])+'</div>'+
 '<div style="font-size:13px;line-height:1.6">'+esc(s[2])+'</div>'+
 '<div style="display:flex;gap:8px;margin-top:12px;justify-content:flex-end">'+
 '<button class="btn btn-sm" data-act="guide-tour-exit">Exit tutorial</button>'+
 (tour>0?'<button class="btn btn-sm" data-act="guide-tour-back">Back</button>':'')+
 '<button class="btn btn-sm btn-primary" data-act="guide-tour-next">'+(tour===STEPS.length-1?'Finish':'Next')+'</button></div>';
 document.body.appendChild(d);
 try{localStorage.setItem('nika-tour',String(tour));}catch(e){}
}
document.addEventListener('click',function(e){
 var t=e.target.closest&&e.target.closest('[data-act]'); if(!t)return;
 var act=t.dataset.act;
 if(act==='guide-tour-start'){e.preventDefault();tour=0;showTour();}
 else if(act==='guide-tour-next'){e.preventDefault();tour++;showTour();if(tour<0)location.hash='#/guide';}
 else if(act==='guide-tour-back'){e.preventDefault();tour--;showTour();}
 else if(act==='guide-tour-exit'){e.preventDefault();tour=-1;showTour();}
 else if(act==='guide-queue'){e.preventDefault();loadQueue();}
 else if(act==='guide-brain'){e.preventDefault();
   fetch('/api/brain/enabled',{method:'POST',headers:{'content-type':'application/json','x-nika-console-token':''},
     body:JSON.stringify({enabled:t.dataset.enabled==='1'})}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);location.reload();}).catch(function(err){alert('Brain setting not saved: '+err.message);});}
},true);
window.__nikaGuide={page:page,aboutPage:aboutPage};
})();

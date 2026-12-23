import assert from 'node:assert';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';
import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
const ROOT=path.join(path.dirname(new URL(import.meta.url).pathname),'..');
const AC=require(path.join(ROOT,'src/autoclients.js'));const {openDb}=require(path.join(ROOT,'src/db.js'));
const B44=require(path.join(ROOT,'src/base44.js'));const HUB2=require(path.join(ROOT,'src/hub2.js'));
let pass=0,fail=0;const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+' :: '+e.stack)}};
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nika-optin-'));const home=path.join(tmp,'home');
const write=(rel,text)=>{const f=path.join(home,rel);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,text);return f};
const read=rel=>fs.readFileSync(path.join(home,rel),'utf8');
write('.claude/settings.json',JSON.stringify({env:{NATIVE_TOKEN:'keep-me',OTHER:'x'},theme:'dark'},null,2));
write('.codex/config.toml','model = "gpt-native"\nmodel_provider = "openai"\n[profiles.native]\nname="keep"\n');
write('AppData/Roaming/Claude/claude_desktop_config.json','{"mcpServers":{"native":{"command":"x"}}}');
write('.cursor/mcp.json','{"mcpServers":{"native":{"url":"https://example.com"}}}');
write('.gemini/settings.json','{"theme":"dark"}');
const db=openDb(path.join(tmp,'t.db'));HUB2.ensureSchema(db);
const base='http://127.0.0.1:8317';const opts={home,platform:'win32',env:{PATH:'',NIKA_DISABLE_REGISTRY:'1'},base,hasApprovedModel:true,hasProviderKey:true};
const snapshot=()=>JSON.stringify({
 clients:db.prepare('SELECT * FROM clients ORDER BY id').all(),
 tokens:db.prepare('SELECT * FROM client_tokens ORDER BY id').all(),
 settings:db.prepare("SELECT * FROM settings WHERE k LIKE 'auto%' ORDER BY k").all(),
 files:['.claude/settings.json','.codex/config.toml','AppData/Roaming/Claude/claude_desktop_config.json','.cursor/mcp.json','.gemini/settings.json'].map(read)});
await t('fresh DB seeds no agent rows/tokens',()=>{assert.equal(db.prepare('SELECT COUNT(*)c FROM clients').get().c,0);assert.equal(db.prepare('SELECT COUNT(*)c FROM client_tokens').get().c,0)});
await t('legacy flags + every trigger detection is read-only, no writes',async()=>{
 db.prepare("INSERT OR REPLACE INTO settings VALUES('auto_configure_clients','1'),('auto_configure_opt_in','1')").run();
 const before=snapshot();
 for(const reason of ['launch','periodic','model-added','settings-on','models-reset','manual-run']){
  const out=await AC.runAutoConfigure(db,base,opts);assert.equal(out.enabled,false,reason);assert.equal(out.writes,0);}
 assert.equal(snapshot(),before);assert.equal(AC.autoEnabled(db),false);assert.equal(AC.legacyAutoFlags(db).ignored,true);});
await t('many detected, only owner-connected Claude Connected, rest Detected—not configured',()=>{
 // Owner-connected Claude Desktop evidence: registered + token + current real request.
 db.prepare("INSERT INTO clients(id,name,kind,enabled,profile,created_at) VALUES('claude-desktop','Claude Desktop','desktop',1,'auto:free-first',?)").run(new Date().toISOString());
 const tok='nika_'+'x'.repeat(24);const {hash}=require(path.join(ROOT,'src/core.js'));
 db.prepare("INSERT INTO client_tokens(id,client_id,token_hash,scopes,revoked,created_at,suffix) VALUES('ct1','claude-desktop',?,'inference,models',0,?,'xxxx')").run(hash(tok),new Date().toISOString());
 db.prepare("INSERT OR REPLACE INTO settings VALUES('auto_clients_state',?)").run(JSON.stringify({results:{'claude-desktop':{id:'claude-desktop',owner_configured:true,lifecycle:'configured_not_verified'}}}));
 const list=AC.statusList(db,{...opts,realRequestOk:{'claude-desktop':true}});
 const connected=list.filter(c=>c.lifecycle==='connected');assert.deepEqual(connected.map(c=>c.id),['claude-desktop']);
 for(const id of ['claude-code','codex','cursor','gemini-cli']){
  const c=list.find(x=>x.id===id);assert.equal(c.lifecycle,'detected_not_configured',id);assert.equal(c.status_label,'Detected — not configured');}
 assert.ok(list.some(c=>c.lifecycle==='not_detected'));
 assert.deepEqual([...new Set(list.map(c=>c.lifecycle))].sort(),['connected','detected_not_configured','not_detected']);});
await t('preview/cancel writes nothing; stale preview rejected',async()=>{
 const def=AC.clientDefs(home,'win32',opts.env).find(d=>d.id==='codex');
 const before=snapshot();const pv=AC.previewConfigure(db,def,base,opts);
 assert.equal(pv.can_configure,true);assert.match(pv.native_preservation,/subscriptions are not touched/);
 assert.equal(snapshot(),before);
 const bad=await AC.configureOne(db,def,base,{...opts,ownerConfirmed:true,previewId:'stale'});
 assert.equal(bad.error,'preview_confirmation_required');assert.equal(snapshot(),before);});
await t('confirm selected only; native preserved; configured not verified',async()=>{
 const defs=AC.clientDefs(home,'win32',opts.env);const codex=defs.find(d=>d.id==='codex');
 const claudeBefore=read('.claude/settings.json'),cursorBefore=read('.cursor/mcp.json');
 const pv=AC.previewConfigure(db,codex,base,opts);
 const out=await AC.configureOne(db,codex,base,{...opts,ownerConfirmed:true,previewId:pv.preview_id,verifyHealth:async()=>true});
 assert.equal(out.lifecycle,'configured_not_verified');assert.match(read('.codex/config.toml'),/profiles\.native/);
 assert.match(read('.codex/config.toml'),/nika-hub/);assert.equal(read('.claude/settings.json'),claudeBefore);
 assert.equal(read('.cursor/mcp.json'),cursorBefore);
 assert.equal(db.prepare("SELECT COUNT(*)c FROM client_tokens WHERE client_id='claude-code'").get().c,0);});
await t('Connected requires real request; token/config/health alone insufficient',()=>{
 let c=AC.statusList(db,opts).find(x=>x.id==='codex');assert.equal(c.lifecycle,'configured_not_verified');
 c=AC.statusList(db,{...opts,realRequestOk:{codex:true}}).find(x=>x.id==='codex');assert.equal(c.lifecycle,'connected');});
await t('disconnect merges native edits made after configure',()=>{
 fs.appendFileSync(path.join(home,'.codex/config.toml'),'\n[profiles.after]\nname="native-after"\n');
 const out=AC.disconnect(db,'codex',opts);assert.ok(out.disconnected);
 const text=read('.codex/config.toml');assert.match(text,/native-after/);assert.match(text,/gpt-native/);
 assert.doesNotMatch(text,/nika-hub|nika_/);
 assert.equal(AC.statusList(db,opts).find(x=>x.id==='codex').lifecycle,'disconnected');});
await t('seven agent states representable',()=>{
 assert.deepEqual(AC.AGENT_LIFECYCLES,['not_detected','detected_not_configured','configuration_pending','configured_not_verified','connected','configuration_error','disconnected']);
 for(const lc of AC.AGENT_LIFECYCLES)assert.ok(AC.AGENT_LIFECYCLE_LABELS[lc]);});
await t('bulk absent in UI/server; individual Configure present',()=>{
 const live=fs.readFileSync(path.join(ROOT,'public/base44/gateway-api-live.js'),'utf8');
 const feat=fs.readFileSync(path.join(ROOT,'public/base44/app-features.js'),'utf8');
 const routing=fs.readFileSync(path.join(ROOT,'public/base44/app-routing.js'),'utf8');
 const srv=fs.readFileSync(path.join(ROOT,'src/server.js'),'utf8');
 assert.match(live,/BULK_CONFIGURATION_REMOVED/);assert.doesNotMatch(routing,/rt-agents-all/);
 assert.match(feat,/client-configure/);assert.match(feat,/Configure/);
 assert.doesNotMatch(srv,/runAutoClients\('model-added'\)|runAutoClients\('settings-on'\)/);
 assert.match(srv,/configure\/preview/);assert.match(srv,/preview_confirmation_required/);});
await t('installer exe-lock retry/abort, never Ignore',()=>{
 const nsi=fs.readFileSync(path.join(ROOT,'electron/installer.nsi'),'utf8');
 assert.match(nsi,/unlock_loop/);assert.match(nsi,/nika-old/);assert.match(nsi,/Nothing was installed/);
 assert.doesNotMatch(nsi,/MB_ABORTRETRYIGNORE/);});
// Providers fixture: owner evidence 3 connected,2 limited,1 not verified,1 not connected + catalog detected
const pdb=openDb(path.join(tmp,'p.db'));HUB2.ensureSchema(pdb);const now=new Date().toISOString();
const prov=(id,enabled=1)=>pdb.prepare('INSERT INTO providers VALUES(?,?,?,?,?,0,?)').run(id,id,'https://example.com/v1','openai-compat',enabled,now);
const key=(pid,ok)=>pdb.prepare("INSERT INTO provider_keys(id,provider_id,label,secret_enc,enabled,created_at,last_test_at,last_test_ok) VALUES(?,?, 'main','x',1,?,?,?)").run(pid+'k',pid,now,ok===null?null:now,ok);
const model=pid=>pdb.prepare(`INSERT INTO models(id,provider_id,upstream_id,display_name,capacity_class,approved,enabled,price_in,price_out,source,modality,created_at) VALUES(?,?, 'm1','m1','free',1,1,0,0,'test','chat',?)`).run(pid+'/m1',pid,now);
for(const id of ['cerebras','mistral','openrouter','google','nvidia','cloudflare','groq']){prov(id);model(id);}
for(const id of ['cerebras','mistral','openrouter','google','nvidia'])key(id,1);
key('cloudflare',null);
for(const id of ['google','nvidia'])pdb.prepare("INSERT INTO requests(id,status,provider,upstream_model,error,created_at) VALUES(?,?,?,?,?,?)").run('429'+id,'error',id,'m1','429 rate limit',now);
pdb.prepare("INSERT INTO catalog_presets(id,name,base_url,auth,free_tier,verified) VALUES('detected-one','Detected One','https://example.com/v1','bearer','free',0)").run();
const beforeP=JSON.stringify({p:pdb.prepare('SELECT * FROM providers ORDER BY id').all(),k:pdb.prepare('SELECT * FROM provider_keys ORDER BY id').all()});
const L=B44.liveData(pdb,8317,k=>({paid_ceiling_usd:'0'})[k]);
await t('provider counts reconcile; configured never labelled connected',()=>{
 const c=L.providerCounts;assert.equal(c.configured,7);assert.equal(c.connected,3);
 assert.equal(c.limited,2);assert.equal(c.notVerified,1);assert.equal(c.notConnected,1);
 assert.equal(c.connected+c.limited+c.notVerified+c.notConnected,7);
 assert.match(L.healthSub,/7 configured · 3 connected · 2 rate limited · 1 not verified · 1 not connected/);
 assert.doesNotMatch(L.healthSub,/7 of 7 connected/);
 const app=fs.readFileSync(path.join(ROOT,'public/base44/app.js'),'utf8');
 assert.match(app,/return c\?c\.connected:/);assert.match(app,/function connectedCount\(\)[^\n]*c\.connected/);assert.doesNotMatch(app,/function connectedCount\(\)[^\n]*c\.configured/);});
await t('provider detected not connected; catalogue display writes nothing; existing preserved',()=>{
 const d=L.providers.find(p=>p.id==='detected-one');assert.equal(d.lifecycle,'detected');assert.equal(d.configured,false);
 assert.equal(L.providers.find(p=>p.id==='cloudflare').lifecycle,'connection_pending');
 assert.equal(L.providers.find(p=>p.id==='groq').lifecycle,'not_connected');
 assert.equal(L.providers.find(p=>p.id==='google').lifecycle,'rate_limited');
 assert.equal(JSON.stringify({p:pdb.prepare('SELECT * FROM providers ORDER BY id').all(),k:pdb.prepare('SELECT * FROM provider_keys ORDER BY id').all()}),beforeP);});
await t('provider explicit connect pending->verified/error surfaces in UI/API',()=>{
 const live=fs.readFileSync(path.join(ROOT,'public/base44/gateway-api-live.js'),'utf8');
 const pages=fs.readFileSync(path.join(ROOT,'public/base44/app-pages.js'),'utf8');
 assert.match(live,/connection_pending/);assert.match(pages,/open-connect/);assert.match(pages,/>Connect /);
 assert.match(fs.readFileSync(path.join(ROOT,'src/base44.js'),'utf8'),/connection_error/);});
console.log(`\n${pass} PASS, ${fail} FAIL`);process.exit(fail?1:0);

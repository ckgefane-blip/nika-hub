import './console-auth.mjs';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const {openDb}=require('../src/db.js');const AC=require('../src/autoclients.js');
const home=fs.mkdtempSync(path.join(os.tmpdir(),'nika-home22-'));
const data=fs.mkdtempSync(path.join(os.tmpdir(),'nika-data22-'));
const db=openDb(path.join(data,'nika.db'));
const base='http://127.0.0.1:8317';const J=path.join;
const put=(rel,content)=>{const f=J(home,rel);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,content);return f;};
const read=rel=>fs.readFileSync(J(home,rel),'utf8');
put('.claude/settings.json',JSON.stringify({model:'opus',env:{FOO:'bar'}}));
put('.codex/config.toml','model = "gpt-5"\nmodel_provider = "openai"\n');
put('.gemini/antigravity/mcp_config.json','{}');
put('.cursor/mcp.json','{}');
// 1) No approved model: model-endpoint configs untouched, detected
let out=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:false});
const by=id=>out.clients.find(c=>c.id===id);
ok('all 15 clients listed incl Antigravity',out.clients.length===15&&!!by('antigravity'));
ok('claude-code detected, config untouched',by('claude-code').status==='detected'&&!read('.claude/settings.json').includes('ANTHROPIC_BASE_URL')&&read('.claude/settings.json').includes('opus'));
ok('codex detected, config untouched',by('codex').status==='detected'&&read('.codex/config.toml').includes('openai')&&!read('.codex/config.toml').includes('nika-hub'));
ok('antigravity Detected + any-provider choice incl Google option',by('antigravity').status==='detected'&&by('antigravity').provider_choice==='any'&&by('antigravity').recommended_providers.some(p=>p.id==='google'&&p.get_key_url==='https://aistudio.google.com/apikey')&&!by('antigravity').get_key_url&&by('antigravity').next_action==='get_api_key');
ok('not-detected truthful',by('windsurf').status==='not_installed');
ok('summary detected counted, none connected',out.summary.detected>=4&&out.summary.connected===0&&out.summary.total===15);
ok('statusList always 15',AC.statusList(db,{home,platform:'win32'}).length===15);
// 2) Model ready + user explicitly opts in: connects
db.prepare("INSERT OR REPLACE INTO settings VALUES('auto_configure_opt_in','1'),('auto_configure_clients','1')").run();
out=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true});
ok('claude connects after user opt-in + model ready',by('claude-code').status==='connected'&&read('.claude/settings.json').includes('ANTHROPIC_BASE_URL'));
// 3) Model removed again: original restored automatically (rc16 hijack repair)
out=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:false});
ok('hijack repaired: original restored',by('claude-code').status==='detected'&&!read('.claude/settings.json').includes('ANTHROPIC_BASE_URL')&&/restored/i.test(by('claude-code').detail));
// 4) Restore all / disconnect all
out=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true});
const ra=AC.restoreAll(db,{home,platform:'win32'});
ok('restoreAll restores configs',ra.restored>=2&&read('.codex/config.toml').includes('openai'));
ok('restoreAll revokes tokens',db.prepare("SELECT COUNT(*)c FROM client_tokens WHERE client_id='claude-code' AND revoked=0").get().c===0);
out=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true});
ok('opt-out respected after restore-all',by('claude-code').status==='disconnected');
// UI/server wiring
const html=fs.readFileSync('public/index.html','utf8'),srv=fs.readFileSync('src/server.js','utf8');
ok('checklist on Command Center',html.includes('Start testing NIKA AI HUB')&&html.includes('Get API key + paste it here')&&html.includes('Detected apps are not Connected yet'));
ok('keys explanation in UI',html.includes('does not create provider accounts')&&html.includes('never see provider keys'));
ok('restore-all + disconnect-all buttons',html.includes('Restore all client configs')&&html.includes('Disconnect all'));
ok('JAEL AI token generate+copy',html.includes('Generate / rotate JAEL AI API key')&&html.includes('Copy API key')&&html.includes('genClientToken'));
ok('claude recovery instructions',html.includes('Claude Code not working?'));
ok('server safety wiring',srv.includes('clientStateOpts()')&&srv.includes('/api/clients/restore-all'));
// Get-free-key flow: every preset official link, majors exact console pages
const {PRESETS,getKeyUrl,GET_KEY_URLS}=require('../src/catalog.js');
ok('93 presets',PRESETS.length===93);
ok('every non-custom preset has official https get-key link',PRESETS.filter(r=>r[0]!=='custom').every(r=>{const u=getKeyUrl({id:r[0],docs_url:r[4]});return u&&u.startsWith('https://')}));
ok('google key console exact',GET_KEY_URLS.google==='https://aistudio.google.com/apikey');
ok('groq key console exact',GET_KEY_URLS.groq==='https://console.groq.com/keys');
ok('openrouter key console exact',GET_KEY_URLS.openrouter==='https://openrouter.ai/settings/keys');
ok('mistral key console exact',GET_KEY_URLS.mistral==='https://console.mistral.ai/api-keys/');
ok('flow visible checklist+providers',html.includes('Get API key ↗')&&html.includes('goProviderKey')&&html.includes('Connect &amp; test'));
console.log(`wave22: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);

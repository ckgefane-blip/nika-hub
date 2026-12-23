import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const {openDb}=require('../src/db.js');const AC=require('../src/autoclients.js');
const home=fs.mkdtempSync(path.join(os.tmpdir(),'nika-home23-'));
const data=fs.mkdtempSync(path.join(os.tmpdir(),'nika-data23-'));
const db=openDb(path.join(data,'nika.db'));const base='http://127.0.0.1:8317';const J=path.join;
const put=(rel,c)=>{const f=J(home,rel);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,c);};
put('.claude/settings.json',JSON.stringify({model:'opus'}));
put('.codex/config.toml','model = "gpt-5"\n');
put('.gemini/antigravity/mcp_config.json','{}');
put('AppData/Roaming/Claude/claude_desktop_config.json','{}');
put('.cursor/mcp.json','{}');
put('AppData/Local/Programs/JAEL AI/JAEL AI.exe','x');
// Stage 1: installed, no key, no model -> ALL Detected, none Connected, configs untouched
let out=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:false,hasProviderKey:false});
const by=id=>out.clients.find(c=>c.id===id);
ok('stage1 zero connected',out.summary.connected===0);
for(const id of ['jael-ai','claude-code','codex','antigravity','claude-desktop','cursor'])
 ok(id+' Detected (not Connected)',by(id).status==='detected'&&by(id).next_action==='get_api_key');
ok('claude any-provider choice, no Anthropic-only mapping',by('claude-code').provider_choice==='any'&&!by('claude-code').get_key_url&&by('claude-code').recommended_providers.length===5);
ok('codex any-provider choice, no OpenAI-only mapping',by('codex').provider_choice==='any'&&!by('codex').get_key_url);
ok('antigravity any-provider choice incl Google option',by('antigravity').provider_choice==='any'&&by('antigravity').recommended_providers.some(p=>p.id==='google'));
ok('copilot any-provider choice',AC.providerFields({id:'copilot'}).provider_choice==='any'&&AC.providerFields({id:'copilot'}).recommended_providers.length===5);
ok('configs untouched stage1 (incl MCP)',!fs.readFileSync(J(home,'.claude/settings.json'),'utf8').includes('ANTHROPIC_BASE_URL')
 &&!fs.readFileSync(J(home,'.gemini/antigravity/mcp_config.json'),'utf8').includes('nika-hub')
 &&!fs.readFileSync(J(home,'.cursor/mcp.json'),'utf8').includes('nika-hub'));
ok('detail says not connected yet + flow',/not connected yet/.test(by('claude-code').detail)&&/Choose a provider/.test(by('claude-code').detail)&&/Add a model/.test(by('claude-code').detail));
// Stage 2: key pasted+tested, model not Added -> still Detected, next=add_model
out=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:false,hasProviderKey:true});
ok('stage2 still Detected, next Add model',by('claude-code').status==='detected'&&by('claude-code').next_action==='add_model'&&out.summary.connected===0);
// Stage 3: model Added -> Connected (manual clients needs_manual)
db.prepare("INSERT OR REPLACE INTO settings VALUES('auto_configure_opt_in','1'),('auto_configure_clients','1')").run();
out=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true,hasProviderKey:true});
ok('stage3 claude/codex/antigravity Connected', ['claude-code','codex','antigravity'].every(id=>by(id).status==='connected'));
ok('stage3 studio Detected awaiting real handshake',by('jael-ai').status==='detected'&&by('jael-ai').next_action==='handshake');
ok('stage3 manual client needs_manual only now',by('claude-desktop').status==='needs_manual');
// Stage 4: model removed -> back to Detected, originals restored, stale state overridden
out=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:false,hasProviderKey:true});
ok('stage4 back to Detected, zero connected',out.summary.connected===0&&by('antigravity').status==='detected');
ok('stage4 configs restored',!fs.readFileSync(J(home,'.claude/settings.json'),'utf8').includes('ANTHROPIC_BASE_URL')
 &&!fs.readFileSync(J(home,'.gemini/antigravity/mcp_config.json'),'utf8').includes('nika-hub'));
const sl=AC.statusList(db,{home,platform:'win32',hasApprovedModel:false,hasProviderKey:false});
ok('statusList never Connected without model + any-provider',sl.every(c=>c.status!=='connected')&&sl.every(c=>c.provider_choice==='any'&&!c.get_key_url));
// UI wording audit
const html=fs.readFileSync('public/index.html','utf8');
ok('clients UI Detected chip + Choose provider + Paste any key',html.includes("['Detected','Not connected','blue']")&&html.includes('providerChoiceHtml')&&html.includes('Paste any key &amp; test'));
ok('checklist Detected->Connected wording',html.includes('Detected apps are not Connected yet')&&html.includes('Detected clients become Connected'));
ok('no Waiting for first model / Paired premature wording',!html.includes('Waiting for first model')&&!html.includes("'Paired'"));
ok('providers Get API key button',html.includes('Get API key ↗ (official)'));
ok('wizard Detected wording',html.includes('Detected is not Connected'));
console.log(`wave23: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);

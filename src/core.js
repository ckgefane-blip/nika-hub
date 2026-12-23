'use strict';
const crypto=require('crypto'),fs=require('fs'),path=require('path'),dns=require('dns').promises;
const GW=require('./gateway');
function vaultKey(dir){const f=path.join(dir,'vault.key');if(fs.existsSync(f))return Buffer.from(fs.readFileSync(f,'utf8'),'hex');const k=crypto.randomBytes(32);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(f,k.toString('hex'),{mode:0o600});return k;}
function enc(key,plain){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);const e=Buffer.concat([c.update(plain,'utf8'),c.final()]);return [iv,c.getAuthTag(),e].map(b=>b.toString('base64')).join('.');}
function dec(key,s){const [iv,tag,e]=s.split('.').map(x=>Buffer.from(x,'base64'));const d=crypto.createDecipheriv('aes-256-gcm',key,iv);d.setAuthTag(tag);return Buffer.concat([d.update(e),d.final()]).toString('utf8');}
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const CLASSES=['public','internal','confidential','restricted'];
// Local detection patterns (Page 11): content is scanned on this machine
// only; a match can only RAISE the classification, never lower it.
const DETECTORS=[
 {kind:'pii',label:'PII (emails, phones, IDs)',max:20,level:'confidential',
  re:/[\w.+-]+@[\w-]+\.[\w.]+|account(?:\s*number)?\s*[:#]?\s*[0-9][0-9-]{4,}|(?:\+\d[\s-]?){10,14}\d|\b\d{3}[- ]\d{3,4}[- ]\d{4}\b/gi},
 {kind:'secrets',label:'Secrets (keys, tokens)',max:10,level:'restricted',
  re:/-----BEGIN|api[_-]?key[\"']?\s*[:=]|password[\"']?\s*[:=]|bearer\s+[a-z0-9._-]{16,}|sk-[A-Za-z0-9_-]{16,}/gi},
 // rc.58: bare topic words (invoice, salary, patient...) are ordinary
 // conversation, not sensitive data. Financial/health raise only with
 // sensitive context: a value, account/card number, or personal record.
 {kind:'financial',label:'Financial terms',max:20,level:'confidential',
  re:/\b(?:bank account|iban|credit card)\b[^\n]{0,24}\d|\b(?:invoice|salary|payment due)\b[^\n]{0,24}(?:[$\u00a3\u20ac\u20a6]\s?\d|\d[\d,]*\.?\d*\s?(?:usd|ngn|eur|gbp|dollars?|naira))|\bmy (?:salary|bank account|credit card|iban)\b[^\n]{0,24}\d/gi},
 {kind:'health',label:'Health information',max:20,level:'confidential',
  re:/\b(?:medical record|prescription)\b[^\n]{0,24}(?:for|of|:)\s*\w|\b(?:diagnosis|blood pressure)\b[^\n]{0,24}(?:\b(?:is|was)\b|:)\s*[\w\d]|\bpatient\b[^\n]{0,16}(?:name|id|record)\b/gi}];
function detectContent(bodyText=''){const text=String(bodyText||'');const matches=[];
 for(const d of DETECTORS){const found=text.match(d.re)||[];
  if(found.length)matches.push({kind:d.kind,label:d.label,level:d.level,count:Math.min(found.length,d.max),max:d.max});}
 const specifics=[];
 if(/[\w.+-]+@[\w-]+\.[\w.]+/.test(text))specifics.push('email');
 if(/account(?:\s*number)?\s*[:#]?\s*[0-9][0-9-]{4,}/i.test(text))specifics.push('account number');
 if(matches.some(m=>m.kind==='secrets'))specifics.push('secret');
 if(matches.some(m=>m.kind==='financial'))specifics.push('financial term');
 if(matches.some(m=>m.kind==='health'))specifics.push('health term');
 return {matches,specifics};}
function normalizeClassification(declared){if(declared===null||declared===undefined||declared==='')return null;const v=String(declared).trim().toLowerCase().replace(/[\s-]+/g,'_');if(CLASSES.includes(v))return v;if(['local_only','localonly','private','secret','top_secret'].includes(v))return 'restricted';return 'confidential';}
function effectiveClassification(declared,bodyText=''){let c=normalizeClassification(declared)||'confidential';
 for(const m of detectContent(bodyText).matches)
  if(CLASSES.indexOf(m.level)>CLASSES.indexOf(c))c=m.level;
 return c;}
const localOnly=c=>c==='confidential'||c==='restricted';
// --- rc.57: separate inspection by request part ---------------------------
// System/developer instructions and tool definitions are client boilerplate:
// ordinary words (email, password, payment) and schema property names such
// as "password": {...} must NOT raise the class. Only a genuine credential
// VALUE in those parts raises to restricted. User/assistant content, tool
// inputs and tool outputs keep the full detectors above.
const PLACEHOLDER_VALUES=new Set(['string','number','boolean','object','array','null','undefined','example','placeholder','redacted','required','optional','true','false','password','api_key','apikey','token','secret','your_api_key','your-api-key','your_password','changeme','none','n/a']);
function credentialValuePresent(text=''){
 const t=String(text||'');
 if(/-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/.test(t))return true;
 if(/\b(?:sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,})/.test(t))return true;
 if(/\bbearer\s+[A-Za-z0-9][A-Za-z0-9._-]{15,}/i.test(t))return true;
 const re=/(?:api[_-]?key|password|passwd|secret|access[_-]?token|auth[_-]?token)\s*(?:[:=]|\bis\b)\s*["']?([^\s"',}\]<]{8,})/gi;
 let m;while((m=re.exec(t))){
  const v=m[1].replace(/["']+$/,'').toLowerCase();
  if(PLACEHOLDER_VALUES.has(v))continue;
  if(/^(?:x{3,}|\*{3,}|\.{3,}|<|your[-_]|example|placeholder|redacted)/.test(v))continue;
  if(/^(?:string|number|boolean|object|array)$/.test(v))continue;
  return true;}
 return false;}
const BOILERPLATE_PARTS=new Set(['system','developer','tool_definitions']);
function partText(v){
 if(v===null||v===undefined)return '';
 if(typeof v==='string')return v;
 if(Array.isArray(v))return v.map(partText).join('\n');
 if(typeof v==='object'){
  if(typeof v.text==='string')return v.text;
  try{return JSON.stringify(v)}catch{return ''}}
 return String(v);}
function inspectParts(parts={}){
 const findings=[];
 for(const [part,value] of Object.entries(parts||{})){
  const text=partText(value);if(!text)continue;
  if(BOILERPLATE_PARTS.has(part)){
   if(credentialValuePresent(text))
    findings.push({part,kind:'secrets',level:'restricted'});
   continue;}
  for(const m of detectContent(text).matches)
   findings.push({part,kind:m.kind,level:m.level});}
 return findings;}
function classifyRequest(declared,parts={}){
 // Explicit declaration is a floor, never downgraded; unrecognised labels
 // fail closed via normalizeClassification. Findings only raise.
 let c=normalizeClassification(declared)||'confidential';
 const findings=inspectParts(parts);
 for(const f of findings)
  if(CLASSES.indexOf(f.level)>CLASSES.indexOf(c))c=f.level;
 return {classification:c,findings};}
// Split a canonicalised request (gateway canonRequest output) into parts.
function requestParts(canon={}){
 const parts={system:[],developer:[],user:[],assistant:[],
  tool_definitions:[],tool_inputs:[],tool_outputs:[]};
 for(const m of canon.messages||[]){
  if(!m)continue;
  const role=String(m.role||'user').toLowerCase();
  if(role==='system')parts.system.push(partText(m.content));
  else if(role==='developer')parts.developer.push(partText(m.content));
  else if(role==='tool'||role==='function')parts.tool_outputs.push(partText(m.content));
  else if(role==='assistant'){
   if(m.content)parts.assistant.push(partText(m.content));
   for(const tc of m.tool_calls||[])
    parts.tool_inputs.push(partText(tc.function?.arguments??tc.arguments??tc.input??''));
   if(m.function_call)parts.tool_inputs.push(partText(m.function_call.arguments||''));}
  else parts.user.push(partText(m.content));}
 if(canon.tools&&canon.tools.length)parts.tool_definitions.push(partText(canon.tools));
 return parts;}

async function ssrfCheck(url,allowLocal=false){let u;try{u=new URL(url)}catch{throw new Error('invalid_url')}
 if(!['http:','https:'].includes(u.protocol))throw new Error('ssrf_blocked');
 const rawHost=u.hostname.replace(/^\[|\]$/g,'').toLowerCase();
 let host=rawHost;
 if(rawHost.startsWith('::ffff:')){
  const tail=rawHost.slice(7);
  const m=tail.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if(m){const hi=parseInt(m[1],16),lo=parseInt(m[2],16);
   host=`${hi>>8}.${hi&255}.${lo>>8}.${lo&255}`;}
  else host=tail;}
 const isMeta=host==='169.254.169.254'||/^169\.254\./.test(host);
 if(isMeta)throw new Error('ssrf_blocked_metadata');
 const isLoop=/^(127\.|0\.0\.0\.0$|::1$|localhost$)/.test(host);
 const isPriv=/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|fc[0-9a-f]{2}:|fd[0-9a-f]{2}:|fe80:)/.test(host);
 const isNumericIp=/^(0x[0-9a-f]+|\d+)$/i.test(host);
 if(isNumericIp&&!allowLocal)throw new Error('ssrf_blocked_private');
 if((isLoop||isPriv)&&!allowLocal)throw new Error('ssrf_blocked_private');
 if(!isLoop&&!isPriv&&!/^\d+\.\d+\.\d+\.\d+$/.test(host)&&!host.includes(':')){try{const a=await dns.lookup(host);const addr=String(a.address||'').replace(/^::ffff:/i,'');if(/^(127\.|0\.0\.0\.0$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$)/.test(addr)&&!(allowLocal&&/^(127\.|::1$)/.test(addr)))throw new Error('ssrf_blocked_dns')}catch(e){if(e.message.startsWith('ssrf'))throw e}}
 return u;}
// Capacity ledger L1-L8: stock/flow typed, anti-double-count. Pools are
// deduped logically, expired pools and pools behind a disabled
// provider/key/model are excluded, and unknown quota/balance is reported
// as unknown (amount null when nothing is known) — never as 0.
function ledger(db){const nowMs=Date.now();
 const prov=new Map(db.prepare('SELECT id,enabled FROM providers').all().map(r=>[r.id,r]));
 const keys=new Map(db.prepare('SELECT id,enabled,expires_at FROM provider_keys').all().map(r=>[r.id,r]));
 const mods=new Map(db.prepare('SELECT id,approved,enabled FROM models').all().map(r=>[r.id,r]));
 const seen=new Set();const pools=[];
 for(const p of db.prepare('SELECT * FROM capacity_pools').all()){
  const dk=[p.provider_id,p.key_id||'',p.model_id||'',p.capacity_class,p.expires_at||'',p.reset_at||''].join('|');
  if(seen.has(dk))continue;seen.add(dk);
  if(p.expires_at&&Date.parse(p.expires_at)<nowMs)continue;
  const pr=prov.get(p.provider_id);if(pr&&!pr.enabled)continue;
  if(p.key_id){const k=keys.get(p.key_id);
   if(!k||!k.enabled||(k.expires_at&&Date.parse(k.expires_at)<nowMs))continue;}
  if(p.model_id){const m=mods.get(p.model_id);if(m&&(!m.approved||!m.enabled))continue;}
  pools.push(p);}
 const stock=(cls,field)=>{const ps=pools.filter(p=>p.capacity_class===cls);
  const known=ps.filter(p=>p[field]!==null&&p[field]!==undefined);
  const amount=known.reduce((a,p)=>a+(+p[field]||0),0);
  return {amount:known.length?amount:(ps.length?null:0),known_amount:amount,
   known_pools:known.length,unknown_pools:ps.length-known.length,
   unknown_count:ps.length-known.length};};
 const delivered=db.prepare("SELECT capacity_class,COALESCE(SUM(tokens),0)t FROM usage_ledger GROUP BY capacity_class").all();
 const d=c=>(delivered.find(x=>x.capacity_class===c)||{}).t||0;
 const cacheSaved=+(db.prepare("SELECT v FROM settings WHERE k='cache_tokens_saved'").get()?.v||0);
 const qev=kind=>db.prepare("SELECT COALESCE(SUM(amount),0)a,COUNT(*)n FROM quota_events WHERE kind=?").get(kind);
 const l1=stock('free','quota_tokens'),l3=stock('limited_time_paid','balance'),l4=stock('paid','balance');
 const l2=qev('no_cap_delivered'),l7=qev('expired');
 const lines=[
  {line:'L1',name:'Recurring free holdings',type:'stock',unit:'tokens/month',...l1},
  {line:'L2',name:'No-cap tail delivered',type:'flow',unit:'tokens delivered',amount:l2.a,events:l2.n},
  {line:'L3',name:'Limited-time paid holdings',type:'stock',unit:'USD balance',...l3},
  {line:'L4',name:'Paid holdings',type:'stock',unit:'USD balance',...l4},
  {line:'L5',name:'Local capacity',type:'stock',unit:'models',amount:db.prepare("SELECT COUNT(*)c FROM models m LEFT JOIN providers p ON p.id=m.provider_id WHERE m.capacity_class='local' AND m.approved=1 AND m.enabled=1 AND (p.id IS NULL OR p.enabled=1)").get().c},
  {line:'L6',name:'Cache/compression avoided',type:'cumulative',unit:'tokens avoided',amount:cacheSaved},
  {line:'L7',name:'Expired/wasted',type:'cumulative',unit:'tokens',amount:l7.a,events:l7.n},
  {line:'L8',name:'Total delivered',type:'cumulative',unit:'tokens delivered',amount:delivered.reduce((a,x)=>a+x.t,0)}];
 return {lines,note:'Holdings and delivered never summed; L8 is delivered only; L6 added to nothing. Expired/disabled/duplicate pools excluded; unknown quota is null/unknown_count, never 0.',pools:pools.length};}
function scoreModel(m,profile,nowMs=Date.now()){let s=(m.quality||50)*0.4+(m.speed||50)*0.2+(m.reliability||50)*0.3;
 const cls={free:30,limited_time_paid:25,local:15,paid:0}[GW.effectiveClass(m)]||0;s+=cls;
 if(profile==='auto:best')s+=(m.quality||50)*0.4;
 if(profile==='auto:private'&&GW.effectiveClass(m)==='local')s+=100;
 if(m.expires_at){const days=(Date.parse(m.expires_at)-nowMs)/864e5;if(days<7)s+=20;if(days<2)s+=20;}
 return s;}
function compress(text){return text.replace(/\s+/g,' ').trim();}
module.exports={vaultKey,enc,dec,hash,CLASSES,normalizeClassification,effectiveClassification,detectContent,credentialValuePresent,inspectParts,classifyRequest,requestParts,DETECTORS:DETECTORS.map(({kind,label,max,level})=>({kind,label,max,level})),localOnly,ssrfCheck,ledger,scoreModel,compress};
// --- Wave 2: bandit (persisted), compression, expiry ---
function banditStats(db){try{return JSON.parse(db.prepare("SELECT v FROM settings WHERE k='bandit_stats'").get()?.v||'{}')}catch{return{}}}
function banditUpdate(db,modelId,ok,latencyMs){const s=banditStats(db);const m=s[modelId]||{a:1,b:1,n:0,lat:0};
 if(ok)m.a++;else m.b++;m.n++;m.lat=m.n?Math.round(m.lat+(latencyMs-m.lat)/m.n):latencyMs;s[modelId]=m;
 db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').run('bandit_stats',JSON.stringify(s));
 // reflect into model reliability (posterior mean) for dashboard truth
 db.prepare('UPDATE models SET reliability=? WHERE id=?').run(Math.round(100*m.a/(m.a+m.b)),modelId);
 return m;}
function banditScore(db,modelId){const m=banditStats(db)[modelId];if(!m||!m.n)return 0;
 const mean=m.a/(m.a+m.b);const ucb=Math.sqrt(2*Math.log(m.n+2)/(m.n)); // exploration bonus
 return (mean-0.5)*40+ucb*10-(m.lat>5000?5:0);}
function compressMessages(messages){let saved=0;const seen=new Set();
 const out=(messages||[]).map(m=>{if(typeof m.content!=='string')return m;
  let c=m.content.replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
  saved+=Math.max(0,Math.ceil((m.content.length-c.length)/4));return {...m,content:c};})
 .filter(m=>{if(m.role!=='system')return true;const k=hash(String(m.content));if(seen.has(k)){saved+=Math.ceil(String(m.content).length/4);return false}seen.add(k);return true;});
 return {messages:out,tokens_saved:saved};}
function expiryAlerts(db,nowMs=Date.now()){let made=0;
 const pools=db.prepare("SELECT * FROM capacity_pools WHERE expires_at IS NOT NULL").all();
 for(const p of pools){const days=(Date.parse(p.expires_at)-nowMs)/864e5;
  for(const t of [7,2,0])if(days<=t&&days>-1){const msg=`Capacity pool ${p.id} (${p.provider_id}/${p.capacity_class}) expires in ${Math.max(0,days).toFixed(1)}d — draw it or lose it`;
   if(!db.prepare('SELECT id FROM alerts WHERE kind=? AND message=?').get('expiry',msg)){
    db.prepare('INSERT INTO alerts VALUES(?,?,?,?,?,?)').run(require('crypto').randomUUID(),'expiry',msg,t===0?'critical':'warn',0,new Date().toISOString());made++;}
   if(days<=0&&p.quota_tokens>0&&!db.prepare("SELECT id FROM quota_events WHERE pool_id=? AND kind='expired'").get(p.id))
    db.prepare('INSERT INTO quota_events VALUES(?,?,?,?,?,?)').run(require('crypto').randomUUID(),p.id,'expired',p.quota_tokens,new Date().toISOString(),'pool expired with remaining quota (L7)');
   break;}}
 return made;}
module.exports.banditStats=banditStats;module.exports.banditUpdate=banditUpdate;
module.exports.banditScore=banditScore;module.exports.compressMessages=compressMessages;
module.exports.expiryAlerts=expiryAlerts;

import './console-auth.mjs';
import fs from 'fs'; import { spawn } from 'child_process';
let pass=0,fail=0; const ok=(n,c)=>{c?pass++:fail++;console.log(c?'PASS':'FAIL',n);};
fs.rmSync('/tmp/nika-test9',{recursive:true,force:true});
const cwd=new URL('..',import.meta.url).pathname;
const srv=spawn('node',['src/server.js'],{cwd,env:{...process.env,PORT:'18342',NIKA_DATA:'/tmp/nika-test9'},stdio:'pipe'});
await new Promise(r=>setTimeout(r,900));
const home=await (await fetch('http://127.0.0.1:18342/legacy')).text();
// searchable combobox present, native 93-option select gone
ok('combobox search input',home.includes('id="ma-provider-search"')&&home.includes('role="combobox"'));
ok('combobox listbox',home.includes('id="ma-provider-list"')&&home.includes('role="listbox"'));
ok('no native preset select',!home.includes('<select id="ma-preset"'));
ok('hidden preset value kept',home.includes('type="hidden" id="ma-preset"'));
ok('clear button',home.includes('id="ma-clear"')&&home.includes('maClear()'));
ok('keyboard handlers',home.includes("e.key==='ArrowDown'")&&home.includes("e.key==='Enter'")&&home.includes("e.key==='Escape'"));
ok('custom pinned',home.includes("pinned:true")&&home.includes('Custom endpoint'));
ok('no-results honest state',home.includes('No providers match'));
ok('class chip in options',home.includes('clsChip(x.capacity_class)'));
ok('count line',home.includes('providers')&&home.includes('matching'));
ok('models search',home.includes('Search approved models'));
ok('proposals search',home.includes('Search discovery proposals'));
ok('providers keys search exists',home.includes('id="q"')&&home.includes('filterPresets'));
ok('wizard provider search',home.includes('id="wizq"')&&home.includes('wizFilter'));
// filter logic extracted and executed
const a=home.indexOf('function maItems');const b=home.indexOf('function maFilter');const m=a>=0&&b>a?[home.slice(a,b)]:null;
ok('maItems extractable',!!m);
const window={_presets:[{id:'groq',name:'Groq',capacity_class:'free',connected:true},
 {id:'openai',name:'OpenAI',capacity_class:'paid'},{id:'ollama',name:'Ollama (local)',capacity_class:'local'}]};
const maItems=new Function('window',m[0]+';return maItems;')(window);
ok('empty query all + custom first',maItems('').length===4&&maItems('')[0].pinned===true);
ok('filter by name',maItems('groq').length===2&&maItems('groq')[1].id==='groq');
ok('filter by class',maItems('free').length===2&&maItems('free')[1].id==='groq');
ok('filter multi-token',maItems('ollama local').length===2);
ok('filter connected',maItems('connected').length===2);
ok('no match only custom pinned',maItems('zzzz').length===1&&maItems('zzzz')[0].pinned===true);
ok('case insensitive',maItems('GROQ').length===2);
// presets API count
const d=await (await fetch('http://127.0.0.1:18342/api/connect/presets')).json();
ok('93 presets served',d.presets.length===93);
console.log(`wave9: ${pass} pass, ${fail} fail`);
srv.kill(); process.exit(fail?1:0);

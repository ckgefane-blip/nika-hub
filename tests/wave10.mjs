import './console-auth.mjs';
import fs from 'fs'; import { spawn } from 'child_process';
let pass=0,fail=0; const ok=(n,c)=>{c?pass++:fail++;console.log(c?'PASS':'FAIL',n);};
fs.rmSync('/tmp/nika-test10',{recursive:true,force:true});
const cwd=new URL('..',import.meta.url).pathname;
const srv=spawn('node',['src/server.js'],{cwd,env:{...process.env,PORT:'18343',NIKA_DATA:'/tmp/nika-test10'},stdio:'pipe'});
await new Promise(r=>setTimeout(r,900));
const B='http://127.0.0.1:18343';
const home=await (await fetch(B+'/legacy')).text();

// Light is the default: :root (no data-theme) is the light palette
ok('light palette on :root default',/:root\{color-scheme:light;/.test(home)&&home.includes('--bg:#f4f7fb'));
ok('dark palette gated on data-theme',home.includes(':root[data-theme="dark"]{color-scheme:dark;'));
ok('pre-paint script defaults light',home.includes("var t='light'")&&home.includes("localStorage.getItem('nika-theme')"));
ok('system only when explicitly chosen',home.includes("else if(v==='system')")&&home.includes('prefers-color-scheme: dark'));
ok('header toggle present',home.includes('id="themetoggle"')&&home.includes('cycleTheme()'));
ok('settings theme select Light/Dark/System',home.includes('id="themesel"')&&home.includes('Light (default)')&&home.includes('System (follow Windows)'));
ok('logo swaps by theme',home.includes("r==='dark'?'/logo-dark.png':'/logo-light.png'"));
ok('default logo is light variant',home.includes('id="brandlogo" src="/logo-light.png"'));
ok('persist localStorage + settings API',home.includes("localStorage.setItem('nika-theme'")&&home.includes("JSON.stringify({theme:themeChoice})"));
ok('init reconciles, no-choice stays light',home.includes('initTheme()')&&home.includes("applyTheme('light',false)"));
ok('scrollbars themed',home.includes('::-webkit-scrollbar-thumb')&&home.includes('scrollbar-color:var(--scroll-thumb)'));

// No hardcoded colours outside the two variable-definition blocks + chart palette
const css=home.slice(home.indexOf('<style>'),home.indexOf('</style>'));
const cssBody=css.slice(css.indexOf('*{box-sizing'));
ok('no hex/rgba in CSS body (all variables)',!/#[0-9a-fA-F]{3,8}|rgba?\(/.test(cssBody));
const jsBody=home.slice(home.indexOf('</style>'));
const jsHex=[...jsBody.matchAll(/#[0-9a-fA-F]{6}/g)].map(m=>m[0]);
ok('JS hex only in chart palette + appearance presets',jsHex.length===70);

// Contrast: text/mut on bg/panel in both themes >= 4.5 (mut >= 4.5 too)
function vars(block){const o={};for(const m of block.matchAll(/--([\w-]+):(#[0-9a-fA-F]{6})/g))o[m[1]]=m[2];return o}
const light=vars(home.slice(home.indexOf(':root{color-scheme:light'),home.indexOf(':root[data-theme')));
const dark=vars(home.match(/:root\[data-theme="dark"\]\{color-scheme:dark;([\s\S]*?)\}/)[1]);
function lum(h){const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*c[0]+.7152*c[1]+.0722*c[2]}
const ratio=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
for(const[name,v]of[['light',light],['dark',dark]]){
 ok(name+' text/bg contrast >=7',ratio(v.text,v.bg)>=7);
 ok(name+' text/panel contrast >=7',ratio(v.text,v.panel)>=7);
 ok(name+' mut/panel contrast >=4.5',ratio(v.mut,v.panel)>=4.5);
 ok(name+' dim/panel contrast >=3.5',ratio(v.dim,v.panel)>=3.5);
 ok(name+' link/panel contrast >=4.5',ratio(v.link,v.panel)>=4.5);
 ok(name+' onpri/pri contrast >=3',ratio(v.onpri,v.pri1)>=3);
}
// every var defined in light also defined in dark (no leak)
ok('dark defines every light var',Object.keys(light).every(k=>k in dark));

// Persistence through settings API (per-user, survives restart via DB)
let r=await fetch(B+'/api/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({theme:'dark'})});
ok('settings POST theme',r.ok);
let st=await (await fetch(B+'/api/settings')).json();
ok('settings GET theme persisted',st.settings.theme==='dark');
await fetch(B+'/api/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({theme:'light'})});
st=await (await fetch(B+'/api/settings')).json();
ok('settings theme switch back light',st.settings.theme==='light');
// logo assets served
ok('logo-light served',(await fetch(B+'/logo-light.png')).ok);
ok('logo-dark served',(await fetch(B+'/logo-dark.png')).ok);

console.log(`wave10: ${pass} pass, ${fail} fail`);
srv.kill(); process.exit(fail?1:0);

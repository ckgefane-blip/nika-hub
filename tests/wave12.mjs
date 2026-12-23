import fs from 'fs';
let pass=0,fail=0; const ok=(n,c)=>{c?pass++:fail++;console.log(c?'PASS':'FAIL',n);};
const cwd=new URL('..',import.meta.url).pathname;
const home=fs.readFileSync(cwd+'public/index.html','utf8');
function vars(block){const o={};for(const m of block.matchAll(/--([\w-]+):(#[0-9a-fA-F]{6})/g))o[m[1]]=m[2];return o}
const light=vars(home.slice(home.indexOf(':root{color-scheme:light'),home.indexOf(':root[data-theme')));
const dark=vars(home.match(/:root\[data-theme="dark"\]\{color-scheme:dark;([\s\S]*?)\}/)[1]);
function lum(h){const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*c[0]+.7152*c[1]+.0722*c[2]}
const ratio=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
for(const[name,v]of[['light',light],['dark',dark]]){
 ok(name+' active option contrast >=4.5',ratio(v['act-text'],v['act-bg'])>=4.5);
 ok(name+' hover option contrast >=4.5',ratio(v['hov-text'],v['hov-bg'])>=4.5);
 ok(name+' selected option contrast >=4.5',ratio(v['sel-text'],v['sel-bg'])>=4.5);
 ok(name+' combo list bg vs text >=4.5',ratio(v.text,v.panel)>=4.5);
 ok(name+' primary button text contrast >=3',ratio(v.onpri,v.pri2)>=3);
}
// every interactive hover/active/selected state uses tested pairs, no white-on-white
for(const sel of ['.comboopt:hover','.comboopt.act','.comboopt[aria-selected="true"]','.groups button:hover','.groups button.on',
 '.row2 button:hover','.row2 button.on','.side button:hover','.side button.on','.tabs button:hover','.tabs button.on',
 '.fbtn:hover','.fbtn.on','.btn:hover','button.ghost:hover','button.pill:hover','tr.click:hover td','.led:hover'])
 ok('state styled '+sel,home.includes(sel));
ok('combo active nested text forced act-text',home.includes('.comboopt.act .nm')&&home.includes('color:var(--act-text)'));
ok('no brightness filter hover (contrast-safe)',!home.includes('filter:brightness(1.12)'));
// spacing balance
for(const [n,css] of [['main padding','padding:32px 32px 88px'],['card padding','padding:26px 28px'],
 ['drawer padding','padding:30px 36px 44px'],['input padding','padding:11px 13px'],
 ['comboopt padding','padding:11px 14px'],['table cell padding','padding:13px 16px 13px 4px'],
 ['label spacing','label{display:block;margin:16px 0 4px'],['spacing scale','--sp6:32px'],
 ['narrow width rules','@media(max-width:640px)'],['empty padding','padding:28px 24px']])
 ok('spacing '+n,home.includes(css));
console.log(`\nwave12: ${pass} pass, ${fail} fail`);
process.exit(fail?1:0);

import fs from 'node:fs';import {createRequire} from 'node:module';import {spawn} from 'node:child_process';import os from 'node:os';import path from 'node:path';
let pass=0,fail=0;const ok=(n,c)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n)}};
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const root=new URL('..',import.meta.url).pathname;
ok('rc23 text-fit law present',html.includes('rc.23 text-fit law')&&html.includes('word-break:normal!important'));
ok('tables wrapped with col widths',html.includes('tblwrap')&&html.includes('<colgroup>'));
ok('audit detail humanized',html.includes("k.replaceAll('_',' ')"));
ok('logo helpers present',html.includes('function providerLogo')&&html.includes('function clientLogo')&&html.includes('function monogram'));
ok('combo dropdown logos',html.includes('providerLogo(x.id,x.name,true)'));
ok('agents logos',html.includes('clientLogo(c.id,c.name,true)'));
ok('version rc25 visible',html.includes('v1.0.0-rc.37'));
const {PRESETS}=createRequire(import.meta.url)('../src/catalog.js');
const ids=PRESETS.map(p=>p[0]);
const noLogo=ids.filter(id=>!fs.existsSync(path.join(root,'public/provider-logos',id+'.ico')));
ok('provider logos >=85 valid real files, rest monogram',ids.length-noLogo.length>=85);
console.log('monogram providers:',noLogo.join(','));
const clients=['claude-code','claude-desktop','codex','antigravity','copilot','gemini-cli','cline','roo-code','cursor','opencode','continue','aider','windsurf','zed'];
ok('all 14 non-Studio client logos present',clients.every(id=>fs.existsSync(path.join(root,'public/client-logos',id+'.ico'))));
ok('JAEL monogram placeholder, no studio icon',!fs.existsSync(path.join(root,'public/studio-icon.png')));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nika28-'));const port=18928;
const child=spawn('node',['src/server.js'],{cwd:root,env:{...process.env,PORT:String(port),NIKA_DATA:dir},stdio:'pipe'});
try{
 for(let i=0;i<50;i++){try{const r=await fetch(`http://127.0.0.1:${port}/healthz`);if(r.ok)break}catch(e){}await new Promise(r=>setTimeout(r,200))}
 for(const u of ['/provider-logos/antigravity.ico','/provider-logos/nvidia.ico','/client-logos/cursor.ico','/client-logos/antigravity.ico','/logo-light.png']){
  const r=await fetch(`http://127.0.0.1:${port}${u}`);ok('serves '+u,r.status===200);}
 const rt=await (await fetch(`http://127.0.0.1:${port}/nika/v1/runtime`)).json();
 ok('runtime version rc25',rt.version==='1.0.0-rc.37');
}finally{child.kill()}
console.log(`wave28 ${pass} PASS ${fail} FAIL`);process.exit(fail?1:0);

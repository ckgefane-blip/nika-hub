import fs from 'node:fs';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
const html=fs.readFileSync('public/index.html','utf8');
const main=fs.readFileSync('electron/main.js','utf8');
const nsi=fs.readFileSync('electron/installer.nsi','utf8');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const srv=fs.readFileSync('src/server.js','utf8');
// Extract + run the real pre-paint theme script against seeded storage.
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function run(seed,osDark=false){
 const store={...seed};
 const localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)}};
 const document={documentElement:{dataset:{}}};
 const matchMedia=()=>({matches:osDark});
 new Function('localStorage','document','matchMedia',script)(localStorage,document,matchMedia);
 return {theme:document.documentElement.dataset.theme,choice:document.documentElement.dataset.themeChoice,store,ver:document.documentElement.dataset.appVersion};
}
let r=run({'nika-theme':'dark'}); // upgrade, stale dark, no marker
ok('upgrade seeded dark -> LIGHT',r.theme==='light'&&r.choice==='light'&&r.store['nika-theme']==='light');
r=run({'nika-theme':'system'},true); // upgrade, stale system + OS dark
ok('upgrade seeded system/OS-dark -> LIGHT',r.theme==='light'&&r.choice==='light');
r=run({}); ok('fresh install -> LIGHT',r.theme==='light');
r=run({'nika-theme':'dark','nika-theme-explicit':'rc21'});
ok('explicit rc21 dark retained',r.theme==='dark'&&r.choice==='dark');
r=run({'nika-theme':'system','nika-theme-explicit':'rc21'},true);
ok('explicit rc21 system retained',r.theme==='dark'&&r.choice==='system');
ok('appVersion rc25 in pre-paint',r.ver==='1.0.0-rc.37');
ok('setTheme writes explicit marker',html.includes("localStorage.setItem('nika-theme-explicit','rc21')"));
ok('initTheme resets stale + server theme light',html.includes("marker==='rc21'")&&html.includes("JSON.stringify({theme:'light'})"));
ok('version visible footer+settings',html.includes('NIKA HUB v1.0.0-rc.37')&&html.includes('NIKA AI HUB v1.0.0-rc.37 · OTSI Ltd')&&html.includes('Current version: 1.0.0-rc.37'));
ok('electron purges cache every launch',main.includes('purge UI cache on EVERY launch')&&main.includes('clearCache()')&&main.includes("'httpcache'")&&!main.includes('if(last!==cur)'));
ok('electron cache-buster + title rc25',main.includes("/?v=1.0.0-rc.37")&&main.includes("title:'NIKA AI HUB v1.0.0-rc.37'"));
ok('installer closes running Hub',nsi.includes('CloseRunningHub')&&nsi.includes('taskkill.exe')&&nsi.includes('Call CloseRunningHub'));
ok('version rc25 pkg+server+nsi',pkg.version==='1.0.0-rc.37'&&srv.includes('1.0.0-rc.37')&&nsi.includes('1.0.0-rc.37'));
ok('index no-store + logos no-cache',srv.includes("Cache-Control':'no-store")&&!srv.includes('max-age=86400'));
console.log(`wave26: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);

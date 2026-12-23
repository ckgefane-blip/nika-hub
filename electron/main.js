'use strict';
// NIKA AI HUB desktop shell: single instance, tray, menu, window state,
// honest update check (no silent self-update; owner installs releases).
const {app,BrowserWindow,Tray,Menu,nativeImage,shell,dialog,session}=require('electron');
const path=require('path'),fs=require('fs');
const APP_VERSION=(()=>{try{return require('../package.json').version}catch{return app.getVersion()}})();
/* rc.48 icon: packaged, electron/icon.png lives inside app.asar.
   BrowserWindow/Tray/nativeImage on Windows need a real file path;
   an asar path silently falls back to the default Electron icon.
   Prefer the asar-unpacked copy (shipped beside app.asar), then the
   dev/repo path. Same existing Hub logo everywhere. */
function iconPath(){const cands=[
  path.join(process.resourcesPath||'','app.asar.unpacked','electron','icon.png'),
  path.join(__dirname,'icon.png'),
  path.join(__dirname,'..','public','app-icon.png')];
 for(const f of cands){try{if(f&&fs.existsSync(f))return f;}catch{}}
 return cands[1];}
const ICON_PATH=iconPath();
try{app.setAppUserModelId('cc.otsi.nika-ai-hub');}catch{}
process.env.PORT=process.env.PORT||'8317';
// URL is dynamic (rc.25): if 8317 is held by an older Hub in the tray or
// another program, the core falls back to a free port and publishes it;
// the shell must follow the real endpoint, never crash on EADDRINUSE.
let URL='http://127.0.0.1:'+process.env.PORT;
let win=null,tray=null,quitting=false;
if(!app.requestSingleInstanceLock()){app.quit();}
else{
 app.on('second-instance',()=>{openConsole();}); // focus existing instance
 function stateFile(){return path.join(app.getPath('userData'),'window-state.json');}
 function loadState(){try{return JSON.parse(fs.readFileSync(stateFile(),'utf8'))}catch{return{width:1400,height:900}}}
 function saveState(){if(!win)return;try{fs.writeFileSync(stateFile(),JSON.stringify(win.getBounds()))}catch{}}
 function createWindow(){const st=loadState();
  win=new BrowserWindow({width:st.width||1400,height:st.height||900,x:st.x,y:st.y,
   title:'NIKA AI HUB v'+APP_VERSION,icon:ICON_PATH,autoHideMenuBar:false,
   webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
  win.loadURL(URL+'/?v='+APP_VERSION);
  /* rc.47: never leave a blank window. If the local page fails to
     load (core still starting after an update), retry a few times;
     the page itself also carries a paint guard with a Reload card. */
  let loadRetries=0;
  win.webContents.on('did-fail-load',(e,code,desc,url,isMain)=>{
   console.log('did-fail-load',code,desc,url);
   if(isMain&&loadRetries<5){loadRetries++;
    setTimeout(()=>{if(win&&!win.isDestroyed())win.loadURL(URL+'/?v='+APP_VERSION);},1000*loadRetries);}});
  win.webContents.on('did-finish-load',()=>{loadRetries=0;});
  win.webContents.on('console-message',(e)=>{try{if(e.level==='error')console.log('page error:',e.message);}catch{}});
  win.webContents.setWindowOpenHandler(({url})=>{shell.openExternal(url);return{action:'deny'};});
  win.on('close',e=>{saveState();if(!quitting){e.preventDefault();win.hide();}});
  win.on('resize',saveState);win.on('move',saveState);}

 function openConsole(){if(!win||win.isDestroyed()){createWindow();return;}
  if(win.isMinimized())win.restore();win.show();win.focus();
  const u=win.webContents.getURL();
  if(!u||u==='about:blank'||win.webContents.isCrashed())win.loadURL(URL+'/?v='+APP_VERSION);}
 async function openHelpFile(rel,title){
  // Packaged: docs are asar-unpacked so the OS can open them; dev: repo path.
  const candidates=[path.join(__dirname,'..',rel),
   path.join(process.resourcesPath||'','app.asar.unpacked',rel)];
  for(const f of candidates){if(fs.existsSync(f)){
   const err=await shell.openPath(f);
   if(!err)return;
   console.log('openPath failed',f,err);break;}}
  // Fallback: show the content in a dialog, honestly.
  try{const content=fs.readFileSync(candidates[0],'utf8');
   await dialog.showMessageBox(win,{type:'info',title,message:title,
    detail:content.slice(0,3500)+(content.length>3500?'\n\n… (full text in '+rel+' inside the app folder)':''),
    buttons:['OK']});}
  catch(e){await dialog.showMessageBox(win,{type:'error',title,
   message:'Could not open '+title,detail:'Looked for '+rel+' in the app folder. Error: '+e.message,buttons:['OK']});}}
 function trayIcon(){const f=ICON_PATH;
  if(fs.existsSync(f)){const im=nativeImage.createFromPath(f);if(!im.isEmpty())return im.resize({width:16,height:16,quality:'best'});}
  return nativeImage.createEmpty();}
 async function checkUpdates(showResult){
  try{const tok=win?await win.webContents.executeJavaScript('window.__nikaConsoleToken||""').catch(()=>''):'';const r=await (await fetch(URL+'/api/update/check',{headers:{'X-NIKA-Console-Token':tok}})).json();
   console.log('Update check:',r.status);
   if(showResult&&win){const msg=JSON.stringify(r.message||'Update check finished.');
    const dl=r.status==='update_available'&&r.download_url?JSON.stringify(r.download_url):'null';
    win.webContents.executeJavaScript(
     '(function(){var dl='+dl+';if(dl&&confirm('+msg+'+"\\n\\nOpen the download page now?"))window.open(dl,"_blank");else if(!dl)alert('+msg+');})()').catch(()=>{});}
   return r;}catch(e){console.log('Update check failed:',e.message);
   if(showResult&&win)win.webContents.executeJavaScript('alert("Could not check for updates — the Hub core is not answering yet. Try again in a moment.")').catch(()=>{});}}
 // Cache purge on upgrade: stale UI cache must never keep a flawed old
 // view. Only HTTP/code caches are cleared; owner data, vault, settings
 // and localStorage (theme + language) are preserved.
 async function purgeCacheOnUpgrade(){
  // rc.21: purge UI cache on EVERY launch (local app, negligible cost).
  // Version-file-only purge failed owners whose last-version already
  // matched while a stale UI/dark view persisted. Owner data, vault,
  // settings and localStorage are preserved; only code/HTTP caches go.
  const vf=path.join(app.getPath('userData'),'last-version.json');
  let last=null;try{last=JSON.parse(fs.readFileSync(vf,'utf8')).version}catch{}
  const cur=app.getVersion();
  try{await session.defaultSession.clearCache();}catch(e){console.log('clearCache',e.message)}
  try{await session.defaultSession.clearStorageData({storages:['cachestorage','serviceworkers','shadercache','httpcache']});}catch(e){console.log('clearStorageData',e.message)}
  try{fs.writeFileSync(vf,JSON.stringify({version:cur,previous:last,at:new Date().toISOString()}))}catch{}
  console.log('UI cache purged',last,'->',cur);}
 // Installer language: NSIS writes installer-language.txt beside the exe
 // and HKCU value; first launch adopts it if owner has not chosen yet.
 function installerLanguage(){
  const map={1033:'en',1049:'ru',3082:'es',1036:'fr',1031:'de',1046:'pt',1025:'ar',2052:'zh',1081:'hi',1130:'yo',en:'en',ru:'ru',es:'es',fr:'fr',de:'de',pt:'pt',ar:'ar',zh:'zh',hi:'hi',yo:'yo'};
  try{const f=path.join(path.dirname(process.execPath),'installer-language.txt');
   const v=fs.readFileSync(f,'utf8').trim().toLowerCase();return map[v]||null}catch{return null}}
 app.setAboutPanelOptions({iconPath:ICON_PATH,applicationName:'NIKA AI HUB',applicationVersion:APP_VERSION,copyright:'Copyright (C) OTSI Ltd',credits:'NIKA AI HUB by OTSI Ltd — private gateway for Jael'});
 app.whenReady().then(async ()=>{
  await purgeCacheOnUpgrade();
  process.env.NIKA_INSTALLER_LANG=installerLanguage()||'';
  // Owner data lives in the per-user app-data folder (writable, survives
  // install/uninstall), never in Program Files.
  process.env.NIKA_DATA=process.env.NIKA_DATA||path.join(app.getPath('userData'),'data');
  fs.mkdirSync(process.env.NIKA_DATA,{recursive:true});
  let info=null;
  try{info=await require('../src/server').start(+process.env.PORT);} // resilient: dynamic fallback port
  catch(e){await dialog.showMessageBox({type:'error',title:'NIKA AI HUB could not start',
    message:'NIKA AI HUB could not start its local gateway.',
    detail:'Reason: '+e.message+'\n\nClose the program using the port, then start NIKA AI HUB again. Your data is safe.',
    buttons:['OK']});quitting=true;app.quit();return;}
  if(info&&info.url)URL=info.url;
  // Wait until the core answers before showing the app window.
  for(let i=0;i<50;i++){try{const r=await fetch(URL+'/healthz');if(r.ok)break;}catch{} await new Promise(r=>setTimeout(r,200));}
  createWindow();
  if(info&&info.fallback){const old=info.existingHub&&info.existingHub.isHub;
   dialog.showMessageBox(win,{type:'info',title:'NIKA AI HUB is running',
    message:'Port '+info.preferred+' was already in use'+(old?' by NIKA AI HUB '+info.existingHub.version+' (probably still in the system tray)':' by another program')+'.',
    detail:'No problem — this Hub is running at '+URL+' and your clients have been updated to this endpoint.\n\nTip: quit the older Hub from the system tray (right-click its icon → Quit) so only one Hub runs.',
    buttons:['OK']}).catch(()=>{});}
  try{tray=new Tray(trayIcon());tray.setToolTip('NIKA AI HUB — private gateway for Jael');
   tray.setContextMenu(Menu.buildFromTemplate([
    {label:'Open NIKA AI HUB',click:openConsole},
    {label:'Check for updates',click:()=>checkUpdates(true)},
    {label:'Start Hub when I sign in',type:'checkbox',checked:(()=>{try{return app.getLoginItemSettings().openAtLogin}catch{return false}})(),click:(item)=>{try{app.setLoginItemSettings({openAtLogin:item.checked});}catch(e){}}},
    {type:'separator'},
    {label:'Quit (stops Hub)',click:()=>{quitting=true;app.quit();}}]));
   tray.on('click',()=>{win&&win.isVisible()?win.hide():openConsole();});}catch(e){console.log('Tray unavailable:',e.message);}
  Menu.setApplicationMenu(Menu.buildFromTemplate([
   {label:'NIKA AI HUB',submenu:[
    {label:'Open console',click:openConsole},
    {label:'Check for updates',click:()=>checkUpdates(true)},
    {type:'separator'},
    {label:'Quit',accelerator:'CmdOrCtrl+Q',click:()=>{quitting=true;app.quit();}}]},
   {label:'View',submenu:[{label:'Reload',accelerator:'CmdOrCtrl+R',click:()=>{if(win)win.webContents.reloadIgnoringCache();}},{type:'separator'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'}]},
   {label:'Help',submenu:[
    {label:'Install guide',click:()=>openHelpFile('INSTALL.md','Install guide')},
    {label:'Vet-once checklist',click:()=>openHelpFile(path.join('docs','VET-ONCE.md'),'Vet-once checklist')},
    {label:'Production audit',click:()=>openHelpFile(path.join('docs','AUDIT-PRODUCTION.md'),'Production audit')},{type:'separator'},{label:'About NIKA AI HUB (OTSI Ltd)',click:()=>dialog.showMessageBox(win,{icon:ICON_PATH,type:'info',title:'About NIKA AI HUB',message:'NIKA AI HUB v'+APP_VERSION,detail:'Publisher: OTSI Ltd\nPrivate gateway for Jael. Local installation, loopback only, no telemetry.',buttons:['OK']})}]}]));
  checkUpdates(false);
  let healthFails=0,restarting=false;
  setInterval(async ()=>{ if(quitting||restarting)return;
   try{const r=await fetch(URL+'/healthz');if(r.ok){healthFails=0;return;}throw new Error('health');}
   catch(e){healthFails++;if(healthFails>=3){restarting=true;healthFails=0;
    try{const i2=await require('../src/server').start(+new URL(URL).port);if(i2&&i2.url)URL=i2.url;}catch(e2){console.log('restart',e2.message);}
    restarting=false;}}},15000);
 });
 app.on('before-quit',()=>{quitting=true;saveState();});
 app.on('window-all-closed',()=>{});
}

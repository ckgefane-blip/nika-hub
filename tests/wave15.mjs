import fs from 'node:fs';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8');
const main=fs.readFileSync('electron/main.js','utf8');
const nsi=fs.readFileSync('electron/installer.nsi','utf8');
const server=fs.readFileSync('src/server.js','utf8');
const keys=JSON.parse(fs.readFileSync('docs/i18n-keys.json','utf8'));
const m=html.match(/const DICT=(\{.*?\});\nconst LANGS=/s);
ok('DICT embedded',!!m);
const DICT=JSON.parse(m[1]);
const LANGS=['en','ru','es','fr','de','pt','ar','zh','hi','yo'];
ok('10 languages in DICT',LANGS.every(l=>DICT[l]));
for(const l of LANGS){
 const ks=Object.keys(DICT[l]);
 ok(`key parity ${l} ${ks.length}/${keys.length}`,ks.length===keys.length&&keys.every(k=>k in DICT[l]&&String(DICT[l][k]).length>0));
}
ok('ru actually Russian',/[А-Яа-я]/.test(DICT.ru['Command Center']));
ok('yo actually Yoruba diacritics',/[ẹọṣàáèéìíòóùú]/.test(DICT.yo['Providers & Keys']+DICT.yo['Command Center']));
ok('ar actually Arabic',/[\u0600-\u06FF]/.test(DICT.ar['Command Center']));
ok('zh actually Chinese',/[\u4e00-\u9fff]/.test(DICT.zh['Command Center']));
ok('hi actually Hindi',/[\u0900-\u097F]/.test(DICT.hi['Command Center']));
ok('RTL ar',html.includes("lang==='ar'?'rtl':'ltr'"));
ok('language persisted local+settings',html.includes("localStorage.setItem('nika-lang'")&&html.includes("JSON.stringify({language:lang})"));
ok('installer language adopted',html.includes('installer_language')&&main.includes('installer-language.txt'));
ok('Settings language select',html.includes('langsel2'));
ok('header language select',html.includes('id="lang"'));
ok('Intl numbers/dates',html.includes('Intl.NumberFormat(lang)')&&html.includes('Intl.DateTimeFormat(lang'));
ok('toast translated',html.includes('e.textContent=tr(String(t))'));
ok('no page-bodies-English note',!html.includes('Page bodies remain English'));
// cache purge
ok('clearCache on upgrade',main.includes('clearCache()')&&main.includes('last-version.json'));
ok('clearStorageData cache only',main.includes("storages:['cachestorage','serviceworkers','shadercache','httpcache']"));
ok('localStorage preserved (not cleared)',!main.includes("'localstorage'"));
ok('no-cache console headers',server.includes("'Cache-Control':'no-store, no-cache, must-revalidate'"));
// installer languages
for(const l of ['English','Russian','SpanishInternational','French','German','PortugueseBR','Arabic','SimpChinese','Hindi','Yoruba'])
 ok('installer MUI_LANGUAGE '+l,nsi.includes('MUI_LANGUAGE "'+l+'"')||nsi.includes('MUI_LANGUAGEEX')&&l==='Yoruba');
ok('installer language dialog',nsi.includes('MUI_LANGDLL_DISPLAY'));
ok('installer writes language file+registry',nsi.includes('installer-language.txt')&&nsi.includes('InstallerLanguage'));
ok('Yoruba LangStrings',nsi.includes('LANG_YORUBA')&&nsi.includes('Bẹ̀rẹ̀ NIKA AI HUB'));
ok('Russian LangStrings',nsi.includes('LANG_RUSSIAN')&&nsi.includes('Запустить NIKA AI HUB'));
ok('version pkg rc + installer APPVERSION present',/^1\.0\.0-rc\.\d+$/.test(JSON.parse(fs.readFileSync('package.json','utf8')).version)&&/APPVERSION "1\.0\.0-rc\.\d+"/.test(nsi));
console.log(`wave15: ${pass}/${pass+fail}`);process.exit(fail?1:0);

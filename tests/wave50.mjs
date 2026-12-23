import fs from 'node:fs';let pass=0,fail=0;const t=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);c?pass++:fail++};
const h=fs.readFileSync('public/index.html','utf8');
for(const s of ['Color mode','Theme preset','Accent color','Background color','Foreground color','UI font size','Content font size','Code font size','Reduce motion','Separate light / dark','Translucent sidebar','Contrast','Full width','Streamer mode','Pointer cursors','Spellcheck','ap-card','nika-appearance','appearanceHTML'])t(s,h.includes(s));
console.log(`wave50 ${pass} PASS ${fail} FAIL`);process.exit(fail?1:0);

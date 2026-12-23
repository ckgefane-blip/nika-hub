#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const cmd=process.argv[2]||'doctor';
if(cmd==='serve'){process.env.PORT=process.argv[3]||8317;require('./server');}
else if(cmd==='restore'){
 // Wave 3: restore an encrypted backup into NIKA_DATA (default ./data).
 // Run with the Hub STOPPED. Usage:
 //   NIKA_DATA=<dir> node src/cli.js restore <backup.enc> <passphrase>
 const file=process.argv[3],pass=process.argv[4];
 if(!file||!pass){console.error('Usage: node src/cli.js restore <backup.enc> <passphrase>');process.exit(2);}
 const DATA=process.env.NIKA_DATA||path.join(__dirname,'..','data');
 const raw=fs.readFileSync(file);
 const isV3=raw.length>48&&raw.subarray(0,4).toString('ascii')==='NKB3';
 const key=crypto.scryptSync(pass,isV3?raw.subarray(4,20):'nika-salt',32);
 const d=crypto.createDecipheriv('aes-256-gcm',key,isV3?raw.subarray(20,32):raw.subarray(0,12));
 d.setAuthTag(isV3?raw.subarray(32,48):raw.subarray(12,28));
 let plain;try{plain=Buffer.concat([d.update(raw.subarray(isV3?48:28)),d.final()]);}
 catch(e){console.error('Restore failed: wrong passphrase or corrupt backup file. Nothing was written.');process.exit(1);}
 let bundle=null;try{bundle=JSON.parse(plain.toString('utf8'))}catch(e){}
 const isV2=bundle&&bundle.format==='nika-backup'&&bundle.version===2;
 const isV1=plain.subarray(0,15).toString('utf8').startsWith('SQLite format 3');
 if(!isV2&&!isV1){console.error('Restore failed: unrecognised backup contents. Nothing was written.');process.exit(1);}
 fs.mkdirSync(DATA,{recursive:true});
 for(const suffix of ['-wal','-shm'])try{fs.rmSync(path.join(DATA,'nika.db'+suffix))}catch(e){}
 if(isV2){
  fs.writeFileSync(path.join(DATA,'nika.db'),Buffer.from(bundle.db,'base64'));
  fs.writeFileSync(path.join(DATA,'vault.key'),bundle.vault_key,{mode:0o600});
  console.log(`Restored backup v2 (created ${bundle.created_at}) into ${DATA}: database + vault key. Start the Hub to use it.`);
 }else{
  fs.writeFileSync(path.join(DATA,'nika.db'),plain);
  console.log(`Restored legacy v1 backup (database only) into ${DATA}. WARNING: no vault key in this backup — saved provider keys will not decrypt; re-enter them in the console.`);
 }
}
else{const {db}=require('./server');const C=require('./core');
 if(cmd==='capacity')console.log(JSON.stringify(C.ledger(db),null,2));
 else if(cmd==='keys')console.log(db.prepare('SELECT provider_id,label,capacity_class,expires_at FROM provider_keys').all());
 else console.log({app:'NIKA Hub',tables:db.prepare("SELECT COUNT(*)c FROM sqlite_master WHERE type='table'").get().c,models:db.prepare('SELECT COUNT(*)c FROM models WHERE approved=1').get().c,presets:db.prepare('SELECT COUNT(*)c FROM catalog_presets').get().c,clients:db.prepare('SELECT name FROM clients').all()});
 process.exit(0);}

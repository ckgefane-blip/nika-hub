'use strict';
// Resilient loopback port selection (rc.25).
// Preferred port (8317) may be held by an older Hub still in the tray,
// a previous install, or another program. That must NEVER crash the
// App with an unhandled EADDRINUSE dialog: probe who holds the port
// (old Hub health/version when it answers), then fall back to a free
// dynamically chosen port and publish the real endpoint.
const http=require('http');

function probeHub(port,timeoutMs=1200){
 return new Promise(resolve=>{
  const req=http.get({host:'127.0.0.1',port,path:'/nika/v1/runtime',timeout:timeoutMs},res=>{
   let d='';res.on('data',c=>{d+=c;if(d.length>65536)req.destroy();});
   res.on('end',()=>{try{const j=JSON.parse(d);
     if(j&&j.app==='NIKA AI HUB')return resolve({isHub:true,version:j.version||'unknown',port:j.port||port,instance_id:j.instance_id||null});
    }catch{}
    resolve({isHub:false});});});
  req.on('timeout',()=>{req.destroy();resolve({isHub:false,unresponsive:true});});
  req.on('error',()=>resolve({isHub:false}));});}

function tryListen(server,port){
 return new Promise((resolve,reject)=>{
  const onErr=e=>{cleanup();reject(e);};
  const onOk=()=>{cleanup();resolve(server.address().port);};
  const cleanup=()=>{server.removeListener('error',onErr);server.removeListener('listening',onOk);};
  server.once('error',onErr);server.once('listening',onOk);
  try{server.listen(port,'127.0.0.1');}catch(e){cleanup();reject(e);}});}

// Listen on preferred port; on EADDRINUSE identify the holder and
// fall back: next ports preferred+1..+20, then an OS-chosen free port.
// Returns {port,preferred,fallback,existingHub}. Never throws for a
// busy port; throws only if even a dynamic port cannot be bound.
async function listenResilient(server,preferred){
 const pref=Number.isFinite(+preferred)?+preferred:8317;
 try{const port=await tryListen(server,pref);
  return {port,preferred:pref,fallback:false,existingHub:null};}
 catch(e){
  if(e.code!=='EADDRINUSE')throw e;
  const existingHub=await probeHub(pref);
  for(let p=pref+1;p<=pref+20;p++){
   try{const port=await tryListen(server,p);
    return {port,preferred:pref,fallback:true,existingHub};}
   catch(e2){if(e2.code!=='EADDRINUSE')throw e2;}}
  const port=await tryListen(server,0); // OS-chosen free port
  return {port,preferred:pref,fallback:true,existingHub};}}

module.exports={probeHub,tryListen,listenResilient};

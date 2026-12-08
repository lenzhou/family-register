/* On-device stand-in for the claude.ai storage the app was written for. Everything stays in IndexedDB. */
(()=>{
const open=()=>new Promise((res,rej)=>{const r=indexedDB.open('family-register',1);r.onupgradeneeded=()=>{r.result.createObjectStore('docs');r.result.createObjectStore('blobs')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
let dbp;const idb=()=>dbp||(dbp=open());
async function run(store,mode,fn){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction(store,mode);const q=fn(t.objectStore(store));t.oncomplete=()=>res(q&&q.result);t.onerror=t.onabort=()=>rej(t.error)})}
const subs=[];const meta={fromCache:false};
async function emit(s){
  if(s.doc){const v=await run('docs','readonly',o=>o.get(s.path));s.cb({exists:!!v,data:()=>v,metadata:meta});}
  else{const range=IDBKeyRange.bound(s.path+'/',s.path+'/￿');const d=await idb();const docs=[];await new Promise((res,rej)=>{const t=d.transaction('docs');t.objectStore('docs').openCursor(range).onsuccess=e=>{const c=e.target.result;if(c){const v=c.value;docs.push({id:c.key.slice(s.path.length+1),data:()=>v});c.continue()}};t.oncomplete=res;t.onerror=()=>rej(t.error)});s.cb({docs,metadata:meta});}
}
const changed=p=>subs.filter(s=>s.path===p||(!s.doc&&p.startsWith(s.path+'/'))).forEach(s=>emit(s).catch(s.err));
const sub=(path,doc,cb,err)=>{const s={path,doc,cb,err:err||(()=>{})};subs.push(s);emit(s).catch(s.err)};
const docRef=path=>({set:async v=>{await run('docs','readwrite',o=>o.put(v,path));changed(path)},delete:async()=>{await run('docs','readwrite',o=>o.delete(path));changed(path)},onSnapshot:(c,e)=>sub(path,true,c,e)});
const db={doc:docRef,collection:n=>({doc:id=>docRef(n+'/'+id),onSnapshot:(c,e)=>sub(n,false,c,e)})};
/* media is stored as raw bytes: more dependable than Blobs in Safari's IndexedDB */
const put=async(id,blob)=>{const buf=await blob.arrayBuffer();await run('blobs','readwrite',o=>o.put({type:blob.type||'application/octet-stream',buf},id))};
const assets={upload:async b=>{const id='local-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);await put(id,b);return{id,contentType:b.type}},delete:async id=>{await run('blobs','readwrite',o=>o.delete(id))}};
window.localMedia={
  get:id=>run('blobs','readonly',o=>o.get(id)),
  put
};
/* Saving a file: iPadOS only allows the share sheet straight after a tap, so ask for one. */
const downloads={save:({filename,data})=>new Promise((res,rej)=>{
  const blob=data instanceof Blob?data:new Blob([data]);
  const type=filename.endsWith('.json')?'application/json':'text/html';
  const file=new File([blob],filename,{type});
  const box=document.createElement('div');box.style.cssText='position:fixed;inset:0;z-index:99;background:#0008;display:grid;place-items:center;padding:16px';
  box.innerHTML='<div class="dlg"><h2>File ready</h2><p></p><div class="row2"><button class="btn ghost">Cancel</button><button class="btn pri">Save file 保存</button></div></div>';
  box.querySelector('p').textContent=filename+' · '+(blob.size/1048576).toFixed(1)+' MB. Choose “Save to Files”.';
  const [no,yes]=box.querySelectorAll('button');
  const cancel=()=>{box.remove();rej({code:'declined'})};
  no.onclick=cancel;
  yes.onclick=async()=>{
    try{
      if(navigator.canShare&&navigator.canShare({files:[file]})) await navigator.share({files:[file]});
      else{const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
      box.remove();res();
    }catch(e){if(e.name==='AbortError')cancel();else{box.remove();rej(e)}}
  };
  document.body.appendChild(box);
})};
const caps={db,assets,downloads,user:{can:async()=>true},dictation:null,sample:null};
const ready=(async()=>{
  if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{});
  if('serviceWorker' in navigator){
    await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller) await new Promise(r=>{navigator.serviceWorker.addEventListener('controllerchange',r,{once:true});setTimeout(r,3000)});
  }
})().catch(()=>{});
window.claude={use:async k=>{await ready;return caps[k]||null}};
})();

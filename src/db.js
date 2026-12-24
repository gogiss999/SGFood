const DB='sgfood-db', STORE='app'
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function readFallback(fallback){try{const saved=localStorage.getItem('sgfood-fallback');return saved?JSON.parse(saved):fallback}catch{return fallback}}
export async function readState(fallback){
 let db
 try{
  db=await openDB()
  const stored=await new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).get('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
  db.close()
  return stored===undefined?readFallback(fallback):stored
 }catch{
  try{db?.close()}catch{}
  return readFallback(fallback)
 }
}
export async function writeState(value){
 let db
 try{
  db=await openDB()
  await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,'state');tx.oncomplete=()=>{try{localStorage.removeItem('sgfood-fallback')}catch{};resolve()};tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('IndexedDB transaction aborted'))})
 }catch(e){console.error('Не удалось сохранить в IndexedDB',e);try{localStorage.setItem('sgfood-fallback',JSON.stringify(value))}catch{}}
 finally{try{db?.close()}catch{}}
}
export function exportJSON(data){const blob=new Blob([JSON.stringify({app:'SGFood',version:2,exportedAt:new Date().toISOString(),data},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`sgfood-backup-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
export async function importJSON(file){if(!file)throw new Error('Файл не выбран');const parsed=JSON.parse(await file.text());if(parsed.app!=='SGFood'||!parsed.data||typeof parsed.data!=='object'||Array.isArray(parsed.data))throw new Error('Файл не похож на резервную копию SGFood');return parsed.data}

const DB='sgfood-db', STORE='app'
let writeQueue=Promise.resolve()

function openDB(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB,1)
  request.onupgradeneeded=()=>{
   const database=request.result
   if(!database.objectStoreNames.contains(STORE))database.createObjectStore(STORE)
  }
  request.onsuccess=()=>{
   const database=request.result
   database.onversionchange=()=>database.close()
   resolve(database)
  }
  request.onerror=()=>reject(request.error||new Error('IndexedDB open failed'))
  request.onblocked=()=>reject(new Error('IndexedDB upgrade is blocked by another tab'))
 })
}

function readFallback(fallback){
 try{
  const saved=localStorage.getItem('sgfood-fallback')
  return saved?JSON.parse(saved):fallback
 }catch{return fallback}
}

export async function readState(fallback){
 let database
 try{
  database=await openDB()
  const stored=await new Promise((resolve,reject)=>{
   const transaction=database.transaction(STORE,'readonly')
   const request=transaction.objectStore(STORE).get('state')
   request.onsuccess=()=>resolve(request.result)
   request.onerror=()=>reject(request.error||new Error('IndexedDB read failed'))
   transaction.onabort=()=>reject(transaction.error||new Error('IndexedDB read aborted'))
  })
  return stored===undefined?readFallback(fallback):stored
 }catch(error){
  console.warn('IndexedDB read failed; using local fallback',error)
  return readFallback(fallback)
 }finally{
  try{database?.close()}catch{}
 }
}

async function persistSnapshot(snapshot){
 let database
 try{
  database=await openDB()
  await new Promise((resolve,reject)=>{
   const transaction=database.transaction(STORE,'readwrite')
   transaction.objectStore(STORE).put(snapshot,'state')
   transaction.oncomplete=resolve
   transaction.onerror=()=>reject(transaction.error||new Error('IndexedDB write failed'))
   transaction.onabort=()=>reject(transaction.error||new Error('IndexedDB write aborted'))
  })
  try{localStorage.removeItem('sgfood-fallback')}catch{}
 }catch(error){
  console.error('Could not save SGFood state to IndexedDB',error)
  try{localStorage.setItem('sgfood-fallback',JSON.stringify(snapshot))}
  catch(fallbackError){console.error('Could not save SGFood fallback state',fallbackError)}
 }finally{
  try{database?.close()}catch{}
 }
}

export function writeState(value){
 // Snapshot at call time so later mutations cannot alter a queued write.
 let snapshot
 try{snapshot=JSON.parse(JSON.stringify(value))}
 catch(error){return Promise.reject(error)}
 // Serialize writes: an older, slower IndexedDB transaction must never overwrite
 // a newer application state. Keep the queue alive after a failed write.
 const operation=writeQueue.then(()=>persistSnapshot(snapshot))
 writeQueue=operation.catch(()=>{})
 return operation
}

export function exportJSON(data){
 const blob=new Blob([JSON.stringify({app:'SGFood',version:2,exportedAt:new Date().toISOString(),data},null,2)],{type:'application/json'})
 const url=URL.createObjectURL(blob)
 const link=document.createElement('a')
 link.href=url
 link.download=`sgfood-backup-${new Date().toISOString().slice(0,10)}.json`
 document.body.appendChild(link)
 link.click()
 link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),1500)
}

export async function importJSON(file){
 if(!file)throw new Error('Файл не выбран')
 const parsed=JSON.parse(await file.text())
 if(parsed.app!=='SGFood'||!parsed.data||typeof parsed.data!=='object'||Array.isArray(parsed.data)){
  throw new Error('Файл не похож на резервную копию SGFood')
 }
 return parsed.data
}

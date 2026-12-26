import React,{useEffect,useState} from 'react'
import {supabase} from './supabase'
import {MessageCircle,Search,Send,LogOut,ArrowLeft,UserRound,RefreshCw,Camera,Trash2,UserX,Settings,X} from 'lucide-react'

function Avatar({url,size=38}){
 return <span className="chatAvatar" style={{width:size,height:size,flexBasis:size,overflow:'hidden',padding:0}}>
  {url?<img src={url} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}}/>:<UserRound size={Math.max(16,size*.48)}/>}
 </span>
}

export default function Chat({language='ru'}){
 const ru=language==='ru'
 const [session,setSession]=useState(null),[profile,setProfile]=useState(null)
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[username,setUsername]=useState('')
 const [mode,setMode]=useState('login'),[query,setQuery]=useState(''),[results,setResults]=useState([])
 const [conversations,setConversations]=useState([]),[active,setActive]=useState(null),[messages,setMessages]=useState([])
 const [draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[savingProfile,setSavingProfile]=useState(false),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true)
 const say=(r,e)=>setNotice(ru?r:e)
 useEffect(()=>{
  let alive=true
  supabase.auth.getSession().then(({data})=>{if(alive)setSession(data.session)})
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);if(!next)setActive(null);setSettingsOpen(false)})
  return()=>{alive=false;subscription.unsubscribe()}
 },[])
 useEffect(()=>{
  if(!session){setProfile(null);setConversations([]);setLoading(false);return}
  let alive=true
  ;(async()=>{
   setLoading(true)
   const {data:p}=await supabase.from('profiles').select('id,username,display_name,avatar_url').eq('id',session.user.id).maybeSingle()
   if(alive)setProfile(p)
   await loadConversations(session.user.id,alive)
   if(alive)setLoading(false)
  })()
  return()=>{alive=false}
 },[session])
 async function loadConversations(userId=session?.user?.id,alive=true){
  if(!userId)return
  const {data:mine,error}=await supabase.from('conversation_members').select('conversation_id').eq('user_id',userId)
  if(error){say('Не удалось загрузить чаты','Could not load chats');return}
  const ids=(mine||[]).map(x=>x.conversation_id)
  if(!ids.length){if(alive)setConversations([]);return}
  const {data:members}=await supabase.from('conversation_members').select('conversation_id,user_id').in('conversation_id',ids)
  const others=(members||[]).filter(x=>x.user_id!==userId)
  const otherIds=[...new Set(others.map(x=>x.user_id))]
  const {data:people}=otherIds.length?await supabase.from('profiles').select('id,username,display_name,avatar_url').in('id',otherIds):{data:[]}
  const {data:latest}=await supabase.from('messages').select('conversation_id,body,created_at,sender_id').in('conversation_id',ids).order('created_at',{ascending:false})
  const next=ids.map(id=>({id,person:(people||[]).find(p=>p.id===others.find(m=>m.conversation_id===id)?.user_id),last:(latest||[]).find(m=>m.conversation_id===id)})).sort((a,b)=>(b.last?.created_at||'').localeCompare(a.last?.created_at||''))
  if(alive)setConversations(next)
 }
 useEffect(()=>{
  if(!active||!session)return
  let alive=true
  const load=async()=>{const {data,error}=await supabase.from('messages').select('id,conversation_id,sender_id,body,created_at').eq('conversation_id',active.id).order('created_at',{ascending:true}).limit(200);if(alive){if(error)say('Не удалось загрузить сообщения','Could not load messages');else setMessages(data||[]) }}
  load()
  const channel=supabase.channel('chat-'+active.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'conversation_id=eq.'+active.id},payload=>{if(alive)setMessages(old=>old.some(m=>m.id===payload.new.id)?old:[...old,payload.new])}).subscribe()
  return()=>{alive=false;supabase.removeChannel(channel)}
 },[active?.id,session])
 async function authenticate(e){
  e.preventDefault();setBusy(true);setNotice('')
  try{
   if(mode==='signup'){
    const clean=username.trim().toLowerCase()
    if(!/^[a-z0-9_]{3,20}$/.test(clean)){say('Никнейм: 3–20 символов, латиница, цифры и _','Username: 3–20 characters, letters, numbers and _');return}
    const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{username:clean},emailRedirectTo:`${window.location.origin}/?tab=community`}})
    if(error)throw error
    if(data.session){const {error:pe}=await supabase.from('profiles').update({username:clean,display_name:clean}).eq('id',data.user.id);if(pe)throw pe}
    say('Регистрация создана. Если включено подтверждение почты, проверь входящие письма.','Account created. If email confirmation is enabled, check your inbox.')
   }else{
    const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error
   }
  }catch(err){say(err.message||'Ошибка авторизации','Authentication error')}
  finally{setBusy(false)}
 }
 async function saveUsername(e){
  e.preventDefault()
  const clean=username.trim().toLowerCase()
  if(!/^[a-z0-9_]{3,20}$/.test(clean)){say('Никнейм: 3–20 символов, латиница, цифры и _','Username: 3–20 characters, letters, numbers and _');return}
  setSavingProfile(true);setNotice('')
  const {data,error}=await supabase.from('profiles').update({username:clean,display_name:clean}).eq('id',session.user.id).select('id,username,display_name,avatar_url').single()
  if(error)say(error.code==='23505'?'Этот никнейм уже занят. Выбери другой.':error.message,'That username is already taken or could not be saved.')
  else setProfile(data)
  setSavingProfile(false)
 }
 async function uploadAvatar(event){
  const file=event.target.files?.[0]
  event.target.value=''
  if(!file)return
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){say('Выбери JPG, PNG или WebP.','Choose a JPG, PNG or WebP image.');return}
  if(file.size>2*1024*1024){say('Размер аватарки не должен превышать 2 МБ.','Avatar must be 2 MB or smaller.');return}
  setBusy(true);setNotice('')
  const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg'
  const path=`${session.user.id}/avatar.${ext}`
  const {error:uploadError}=await supabase.storage.from('avatars').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'})
  if(uploadError){say(uploadError.message,'Could not upload avatar.');setBusy(false);return}
  const {data}=supabase.storage.from('avatars').getPublicUrl(path)
  const avatar_url=`${data.publicUrl}?v=${Date.now()}`
  const {data:updated,error}=await supabase.from('profiles').update({avatar_url}).eq('id',session.user.id).select('id,username,display_name,avatar_url').single()
  if(error)say(error.message,'Could not save avatar.')
  else {setProfile(updated);say('Аватарка обновлена.','Avatar updated.')}
  setBusy(false)
 }
 async function removeAvatar(){
  if(!profile?.avatar_url)return
  setBusy(true)
  const files=['jpg','png','webp'].map(ext=>`${session.user.id}/avatar.${ext}`)
  const {error}=await supabase.storage.from('avatars').remove(files)
  if(error){say(error.message,'Could not remove avatar.');setBusy(false);return}
  const {data,error:updateError}=await supabase.from('profiles').update({avatar_url:null}).eq('id',session.user.id).select('id,username,display_name,avatar_url').single()
  if(updateError)say(updateError.message,'Could not update profile.')
  else {setProfile(data);say('Аватарка удалена.','Avatar removed.')}
  setBusy(false)
 }
 async function deleteAccount(){
  const confirmed=window.confirm(ru?'Удалить аккаунт SGFood без возможности восстановления? Профиль, аватарка и сообщения будут удалены.':'Permanently delete your SGFood account? Your profile, avatar and messages will be deleted.')
  if(!confirmed)return
  setBusy(true);setNotice('')
  const {error}=await supabase.functions.invoke('delete-account',{method:'POST',body:{}})
  if(error){say(error.message||'Не удалось удалить аккаунт.','Could not delete account.');setBusy(false);return}
  await supabase.auth.signOut()
  setActive(null);setMessages([]);setProfile(null);setSettingsOpen(false);setBusy(false)
  say('Аккаунт удалён.','Account deleted.')
 }
 async function searchUsers(value){
  setQuery(value)
  if(value.trim().length<2){setResults([]);return}
  const {data,error}=await supabase.from('profiles').select('id,username,display_name,avatar_url').ilike('username',value.trim().replace(/[,%()]/g,'')+'%').neq('id',session.user.id).limit(12)
  if(error)say('Ошибка поиска пользователей','User search failed');else setResults(data||[])
 }
 async function startChat(person){
  setBusy(true)
  const {data,error}=await supabase.rpc('start_direct_conversation',{other_user_id:person.id})
  if(error){say(error.message,'Could not start chat');setBusy(false);return}
  await loadConversations()
  setActive({id:data,person});setMessages([]);setResults([]);setQuery('');setBusy(false)
 }
 async function sendMessage(e){
  e?.preventDefault()
  const body=draft.trim()
  if(!body||!active||!session)return
  setDraft('')
  const {error}=await supabase.from('messages').insert({conversation_id:active.id,sender_id:session.user.id,body})
  if(error){setDraft(body);say(error.message||'Не удалось отправить сообщение','Message could not be sent')}
  else loadConversations()
 }
 async function signOut(){await supabase.auth.signOut();setActive(null);setMessages([]);setSettingsOpen(false)}
 if(loading)return <section className="chatPanel"><p>{ru?'Загрузка чата…':'Loading chat…'}</p></section>
 if(!session)return <section className="chatPanel">
  <div className="chatIntro"><div className="chatIcon"><MessageCircle/></div><h2>{ru?'Сообщество SGFood':'SGFood community'}</h2><p>{ru?'Общайся с другими пользователями приложения. Для переписки нужна регистрация.':'Chat with other app users. An account is required.'}</p></div>
  <div className="chatMode"><button className={mode==='login'?'selected':''} onClick={()=>setMode('login')}>{ru?'Войти':'Sign in'}</button><button className={mode==='signup'?'selected':''} onClick={()=>setMode('signup')}>{ru?'Регистрация':'Sign up'}</button></div>
  <form className="chatForm" onSubmit={authenticate}>
   {mode==='signup'&&<label>{ru?'Никнейм':'Username'}<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="например, alex_22" autoCapitalize="none" required/></label>}
   <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required/></label>
   <label>{ru?'Пароль':'Password'}<input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='signup'?'new-password':'current-password'} minLength="6" required/></label>
   <button className="primary full" disabled={busy}>{busy?(ru?'Подождите…':'Please wait…'):(mode==='signup'?(ru?'Создать аккаунт':'Create account'):(ru?'Войти в чат':'Open chat'))}</button>
  </form>
  {notice&&<p className="chatNotice">{notice}</p>}
 </section>
 if(!profile||profile.username?.startsWith("user_"))return <section className="chatPanel">
  <div className="chatIntro"><div className="chatIcon"><UserRound/></div><h2>{ru?"Выбери никнейм":"Choose a username"}</h2><p>{ru?"По нему другие пользователи смогут найти тебя в SGFood.":"Other SGFood users will find you by this username."}</p></div>
  <form className="chatForm" onSubmit={saveUsername}>
   <label>{ru?"Никнейм":"Username"}<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="например, alex_22" autoCapitalize="none" required/></label>
   <small>{ru?"3–20 символов: латинские буквы, цифры и нижнее подчёркивание.":"3–20 characters: letters, numbers and underscores."}</small>
   <button className="primary full" disabled={savingProfile}>{savingProfile?(ru?"Сохраняем…":"Saving…"):(ru?"Сохранить никнейм":"Save username")}</button>
   <button type="button" className="secondary full" onClick={signOut}>{ru?"Выйти":"Sign out"}</button>
  </form>
  {notice&&<p className="chatNotice">{notice}</p>}
 </section>
 return <section className="chatPanel">
  {active?<>
   <div className="chatHeader"><button className="chatBack" onClick={()=>setActive(null)}><ArrowLeft size={18}/></button><Avatar url={active.person?.avatar_url}/><div><b>{active.person?.display_name||active.person?.username||'Пользователь'}</b><small>@{active.person?.username||''}</small></div></div>
   <div className="chatMessages">{messages.map(m=><div key={m.id} className={'chatBubble '+(m.sender_id===session.user.id?'mine':'theirs')}><span>{m.body}</span><small>{new Date(m.created_at).toLocaleTimeString(ru?'ru-RU':'en-GB',{hour:'2-digit',minute:'2-digit'})}</small></div>)}</div>
   <form className="chatComposer" onSubmit={sendMessage}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder={ru?'Сообщение…':'Message…'} maxLength="4000"/><button className="primary" disabled={!draft.trim()} aria-label={ru?'Отправить':'Send'}><Send size={17}/></button></form>
  </>:<>
   <div className="chatTitleRow"><div><h2>{ru?'Сообщения':'Messages'}</h2><small>@{profile?.username||session.user.email}</small></div><button className="chatIconButton" onClick={()=>loadConversations()} aria-label="Refresh"><RefreshCw size={17}/></button><button className="chatIconButton" onClick={signOut} aria-label={ru?'Выйти':'Sign out'}><LogOut size={17}/></button></div>
   <div className="chatAccount">
    <Avatar url={profile.avatar_url} size={54}/>
    <div className="chatAccountInfo"><b>{profile.display_name||profile.username}</b><small>{ru?'Твой профиль':'Your profile'} · @{profile.username}</small></div>
    <label className="chatIconButton chatUpload" title={ru?'Загрузить аватарку':'Upload avatar'}><Camera size={17}/><input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadAvatar} disabled={busy}/></label>
    {profile.avatar_url&&<button className="chatIconButton" onClick={removeAvatar} disabled={busy} aria-label={ru?'Удалить аватарку':'Remove avatar'}><Trash2 size={16}/></button>}
   </div>
   <div className="chatAccountActions">
    <small>{ru?'Аватарка: JPG, PNG или WebP, до 2 МБ':'Avatar: JPG, PNG or WebP, up to 2 MB'}</small>
    <button className="chatDeleteAccount" onClick={deleteAccount} disabled={busy}><UserX size={15}/>{ru?'Удалить аккаунт':'Delete account'}</button>
   </div>
   <div className="chatTitleRow"><div><h2>{ru?'Сообщения':'Messages'}</h2><small>@{profile?.username||session.user.email}</small></div><button className="chatIconButton" onClick={()=>loadConversations()} aria-label={ru?'Обновить':'Refresh'}><RefreshCw size={17}/></button><button className="chatIconButton" onClick={()=>setSettingsOpen(v=>!v)} aria-label={ru?'Настройки чата':'Chat settings'} title={ru?'Настройки':'Settings'}><Settings size={18}/></button></div>
   {settingsOpen?<div className="chatSettingsView">
    <div className="chatSettingsHeading"><div><h3>{ru?'Настройки аккаунта':'Account settings'}</h3><small>{ru?'Профиль сообщества SGFood':'SGFood community profile'}</small></div><button className="chatIconButton" onClick={()=>setSettingsOpen(false)} aria-label={ru?'Закрыть настройки':'Close settings'}><X size={18}/></button></div>
    <div className="chatAccount">
     <Avatar url={profile.avatar_url} size={58}/>
     <div className="chatAccountInfo"><b>{profile.display_name||profile.username}</b><small>@{profile.username}</small></div>
    </div>
    <div className="chatSettingsActions">
     <label className="chatSettingsButton"><Camera size={17}/>{ru?'Установить / изменить аватарку':'Set / change avatar'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadAvatar} disabled={busy}/></label>
     {profile.avatar_url&&<button className="chatSettingsButton" onClick={removeAvatar} disabled={busy}><Trash2 size={16}/>{ru?'Удалить аватарку':'Remove avatar'}</button>}
     <small className="chatSettingsHint">{ru?'JPG, PNG или WebP · до 2 МБ':'JPG, PNG or WebP · up to 2 MB'}</small>
     <button className="chatSettingsButton" onClick={signOut}><LogOut size={16}/>{ru?'Выйти из аккаунта':'Sign out'}</button>
     <button className="chatSettingsButton danger" onClick={deleteAccount} disabled={busy}><UserX size={16}/>{ru?'Удалить аккаунт':'Delete account'}</button>
    </div>
   </div>:<>
   <div className="chatSearch"><Search size={17}/><input value={query} onChange={e=>searchUsers(e.target.value)} placeholder={ru?'Найти по никнейму…':'Find by username…'}/></div>
   {results.length>0&&<div className="chatResults">{results.map(p=><button key={p.id} onClick={()=>startChat(p)} disabled={busy}><Avatar url={p.avatar_url}/><span><b>{p.display_name||p.username}</b><small>@{p.username}</small></span><MessageCircle size={17}/></button>)}</div>}
   <div className="chatList">{conversations.map(c=><button key={c.id} className="chatListItem" onClick={()=>setActive(c)}><Avatar url={c.person?.avatar_url}/><span><b>{c.person?.display_name||c.person?.username||'Пользователь'}</b><small>{c.last?.body|| (ru?'Нет сообщений':'No messages')}</small></span><small>{c.last?.created_at?new Date(c.last.created_at).toLocaleDateString(ru?'ru-RU':'en-GB'):' '}</small></button>)}</div>
   {!conversations.length&&!results.length&&<div className="chatEmpty"><MessageCircle size={28}/><b>{ru?'Пока нет переписок':'No conversations yet'}</b><p>{ru?'Найди пользователя по никнейму выше, чтобы начать общение.':'Search for a username above to start a conversation.'}</p></div>}
   </>}
  </>}
  {notice&&<p className="chatNotice">{notice}</p>}
 </section>
}

import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {supabase} from './supabase'
import MusicPlayer from './MusicPlayer'
import {MessageCircle,Search,Send,LogOut,ArrowLeft,UserRound,RefreshCw,Camera,Trash2,UserX,Settings,X,Users,Pin,BellOff,Bell,Trash,UserPlus,Crown,Check} from 'lucide-react'

function Avatar({url,size=38,isGroup=false}){
 return <span className="chatAvatar" style={{width:size,height:size,flexBasis:size,overflow:'hidden',padding:0}}>
  {url?<img src={url} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}}/>:isGroup?<Users size={Math.max(16,size*.48)}/>:<UserRound size={Math.max(16,size*.48)}/>}
 </span>
}

export default function Chat({language='ru'}){
 const ru=language==='ru'
 const [session,setSession]=useState(null),[profile,setProfile]=useState(null)
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[username,setUsername]=useState('')
 const [mode,setMode]=useState('login'),[query,setQuery]=useState(''),[results,setResults]=useState([])
 const [conversations,setConversations]=useState([]),[active,setActive]=useState(null),[messages,setMessages]=useState([])
 const [draft,setDraft]=useState(''),[replyTarget,setReplyTarget]=useState(null),[pinnedMessages,setPinnedMessages]=useState([]),[busy,setBusy]=useState(false),[savingProfile,setSavingProfile]=useState(false),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[settingsOpen,setSettingsOpen]=useState(false),[friendsOpen,setFriendsOpen]=useState(false),[chatOptions,setChatOptions]=useState(null),[chatPrefs,setChatPrefs]=useState({pinned:[],muted:[]}),[appearanceDraft,setAppearanceDraft]=useState({}),[pressingId,setPressingId]=useState(null),[selectedMessageId,setSelectedMessageId]=useState(null),[groupComposer,setGroupComposer]=useState(false),[groupName,setGroupName]=useState(''),[groupInfoOpen,setGroupInfoOpen]=useState(false),[groupInvitations,setGroupInvitations]=useState([]),[pinnedBannerActionsOpen,setPinnedBannerActionsOpen]=useState(false)
 const pressTimer=useRef(null),messagePressTimer=useRef(null),pinnedBannerPressTimer=useRef(null),pinnedBannerLongPressed=useRef(false),messageLongPressed=useRef(false),noticeTimer=useRef(null),longPressed=useRef(false),messagesRef=useRef(null),composerRef=useRef(null),wasAtBottomRef=useRef(true),swipeStartRef=useRef(null)
 const lightTheme=typeof document!=='undefined'&&document.querySelector('.app')?.classList.contains('light')
 const defaultChatColors=lightTheme?{mineBg:'#087477',mineText:'#ffffff',theirsBg:'#eee5d7',theirsText:'#21484a'}:{mineBg:'#a9dfb6',mineText:'#173b2a',theirsBg:'#294235',theirsText:'#f2f5ee'}
 const say=(r,e)=>{if(noticeTimer.current)window.clearTimeout(noticeTimer.current);setNotice(ru?r:e);noticeTimer.current=window.setTimeout(()=>setNotice(''),2000)}
 useEffect(()=>()=>{if(noticeTimer.current)window.clearTimeout(noticeTimer.current)},[])
 useEffect(()=>{if(!session?.user?.id)return;try{const saved=JSON.parse(localStorage.getItem('sgfood-chat-prefs-'+session.user.id)||'{}');setChatPrefs({pinned:Array.isArray(saved.pinned)?saved.pinned:[],muted:Array.isArray(saved.muted)?saved.muted:[],appearance:saved.appearance&&typeof saved.appearance==='object'?saved.appearance:{},messageScale:Number.isFinite(saved.messageScale)?Math.min(1.3,Math.max(.8,saved.messageScale)):1})}catch{setChatPrefs({pinned:[],muted:[],appearance:{},messageScale:1})}},[session?.user?.id])
 function saveChatPrefs(next){setChatPrefs(next);try{localStorage.setItem('sgfood-chat-prefs-'+session.user.id,JSON.stringify(next))}catch{}}
 function updateChatColor(key,value){setAppearanceDraft(current=>({...current,[key]:value}))}
 function updateMessageScale(value){const next={...chatPrefs,messageScale:Number(value)};saveChatPrefs(next)}
 function applyChatPalette(palette){setAppearanceDraft({...palette})}
 function saveChatAppearance(){saveChatPrefs({...chatPrefs,appearance:{...appearanceDraft}});say('Оформление сообщений сохранено.','Message appearance saved.')}
 function resetChatColors(){setAppearanceDraft({});say('Выбраны стандартные цвета. Нажми «Сохранить цвета».','Default colors selected. Tap “Save colors”.')}
 function beginLongPress(chat){longPressed.current=false;setPressingId(chat.id);pressTimer.current=window.setTimeout(()=>{longPressed.current=true;setPressingId(null);setChatOptions(chat)},600)}
 function cancelLongPress(){if(pressTimer.current)window.clearTimeout(pressTimer.current);pressTimer.current=null;setPressingId(null)}
 function beginMessageLongPress(message){
  if(messagePressTimer.current)window.clearTimeout(messagePressTimer.current)
  messageLongPressed.current=false
  messagePressTimer.current=window.setTimeout(()=>{messageLongPressed.current=true;setSelectedMessageId(message.id);if(navigator.vibrate)navigator.vibrate(12)},480)
 }
 function cancelMessageLongPress(){if(messagePressTimer.current)window.clearTimeout(messagePressTimer.current);messagePressTimer.current=null}
 function handleMessagePointerUp(){cancelMessageLongPress()}
 useEffect(()=>()=>{if(messagePressTimer.current)window.clearTimeout(messagePressTimer.current);if(pinnedBannerPressTimer.current)window.clearTimeout(pinnedBannerPressTimer.current)},[])
 function openChatFromList(chat){if(longPressed.current){longPressed.current=false;return}setActive(chat);setFriendsOpen(false)}
 async function removeChat(chat){const {error}=await supabase.from('conversation_members').delete().eq('conversation_id',chat.id).eq('user_id',session.user.id);if(error){say(error.message,'Could not remove chat');return}setChatOptions(null);if(active?.id===chat.id){setActive(null);setMessages([])}await loadConversations();say('Чат удалён из твоего списка. История у собеседника сохранится.','Chat removed from your list. The other participant keeps their history.')}
 function togglePinned(chat){const pinned=chatPrefs.pinned.includes(chat.id)?chatPrefs.pinned.filter(id=>id!==chat.id):[chat.id,...chatPrefs.pinned];saveChatPrefs({...chatPrefs,pinned});setChatOptions(null)}
 function toggleMuted(chat){const muted=chatPrefs.muted.includes(chat.id)?chatPrefs.muted.filter(id=>id!==chat.id):[...chatPrefs.muted,chat.id];saveChatPrefs({...chatPrefs,muted});setChatOptions(null)}
 useEffect(()=>{
  let alive=true
  supabase.auth.getSession().then(({data})=>{if(alive)setSession(data.session)})
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);if(!next)setActive(null);setSettingsOpen(false)})
  return()=>{alive=false;subscription.unsubscribe()}
 },[])
 useEffect(()=>{
  if(!session){setProfile(null);setConversations([]);setGroupInvitations([]);setLoading(false);return}
  let alive=true
  ;(async()=>{
   setLoading(true)
   const {data:p}=await supabase.from('profiles').select('id,username,display_name,avatar_url').eq('id',session.user.id).maybeSingle()
   if(alive){setProfile(p);try{const saved=JSON.parse(localStorage.getItem('sgfood-chat-prefs-'+session.user.id)||'{}');setAppearanceDraft(saved.appearance&&typeof saved.appearance==='object'?saved.appearance:{})}catch{setAppearanceDraft({})}}
   await Promise.all([loadConversations(session.user.id,alive),loadGroupInvitations(session.user.id)])
   if(alive)setLoading(false)
  })()
  return()=>{alive=false}
 },[session])
 useEffect(()=>{if(!session)return;const channel=supabase.channel('chat-notifications-'+session.user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},async payload=>{const message=payload.new;if(message.sender_id===session.user.id||chatPrefs.muted.includes(message.conversation_id))return;if('Notification'in window&&Notification.permission==='granted'){const {data:sender}=await supabase.from('profiles').select('username').eq('id',message.sender_id).maybeSingle();const nickname=sender?.username||'Пользователь';const notification=new Notification('SGFood • Новое сообщение',{body:`От «${nickname}»\n${message.body}`,tag:'sgfood-chat-'+message.conversation_id});notification.onclick=()=>{window.focus();notification.close()}}loadConversations()}).subscribe();return()=>{supabase.removeChannel(channel)}},[session,chatPrefs.muted]);
 useEffect(()=>{if(!session)return;const refresh=async()=>{const list=await loadConversations();if(active?.isGroup)setActive(list.find(x=>x.id===active.id)||active)};const channel=supabase.channel('group-membership-'+session.user.id).on('postgres_changes',{event:'*',schema:'public',table:'conversation_members'},refresh).on('postgres_changes',{event:'UPDATE',schema:'public',table:'conversations'},refresh).subscribe();const invites=supabase.channel('group-invitations-'+session.user.id).on('postgres_changes',{event:'*',schema:'public',table:'group_invitations',filter:'invitee_id=eq.'+session.user.id},()=>loadGroupInvitations()).subscribe();return()=>{supabase.removeChannel(channel);supabase.removeChannel(invites)}},[session,active?.id])
 async function loadGroupInvitations(userId=session?.user?.id){
  if(!userId)return []
  const {data:invites,error}=await supabase.from('group_invitations').select('id,conversation_id,invited_by,created_at').eq('invitee_id',userId).eq('status','pending').order('created_at',{ascending:false})
  if(error){say('Не удалось загрузить приглашения','Could not load invitations');return []}
  if(!invites?.length){setGroupInvitations([]);return []}
  const groupIds=[...new Set(invites.map(x=>x.conversation_id))]
  const inviterIds=[...new Set(invites.map(x=>x.invited_by))]
  const [{data:groups},{data:people}]=await Promise.all([
   supabase.from('conversations').select('id,title,avatar_url').in('id',groupIds),
   supabase.from('profiles').select('id,username,display_name,avatar_url').in('id',inviterIds)
  ])
  const next=invites.map(invite=>({...invite,group:(groups||[]).find(x=>x.id===invite.conversation_id),inviter:(people||[]).find(x=>x.id===invite.invited_by)}))
  setGroupInvitations(next)
  return next
 }
 async function acceptGroupInvitation(invitation){
  setBusy(true)
  try{
   const {data:groupId,error}=await supabase.rpc('accept_group_invitation',{p_invitation_id:invitation.id})
   if(error)throw error
   await loadGroupInvitations()
   const list=await loadConversations()
   const group=list?.find(item=>item.id===groupId)
   if(group)setActive(group)
   setFriendsOpen(false)
   say('Ты вступил(а) в группу','You joined the group')
  }catch(error){say(error.message||'Не удалось принять приглашение','Could not accept invitation')}
  finally{setBusy(false)}
 }
 async function declineGroupInvitation(invitation){
  setBusy(true)
  const {error}=await supabase.from('group_invitations').update({status:'declined',responded_at:new Date().toISOString()}).eq('id',invitation.id).eq('invitee_id',session.user.id).eq('status','pending')
  if(error)say(error.message,'Could not decline invitation')
  else{await loadGroupInvitations();say('Приглашение отклонено','Invitation declined')}
  setBusy(false)
 }
 async function loadConversations(userId=session?.user?.id,alive=true){
  if(!userId)return
  const {data:mine,error}=await supabase.from('conversation_members').select('conversation_id').eq('user_id',userId)
  if(error){say('Не удалось загрузить чаты','Could not load chats');return}
  const ids=(mine||[]).map(x=>x.conversation_id)
  if(!ids.length){if(alive)setConversations([]);return []}
  const {data:members,error:membersError}=await supabase.from('conversation_members').select('conversation_id,user_id,role').in('conversation_id',ids)
  if(membersError){say('Не удалось загрузить участников чатов','Could not load chat members');return []}
  const memberIds=[...new Set((members||[]).map(x=>x.user_id))]
  const {data:people}=memberIds.length?await supabase.from('profiles').select('id,username,display_name,avatar_url').in('id',memberIds):{data:[]}
  const {data:chatRows}=await supabase.from('conversations').select('id,conversation_type,title,avatar_url,created_by').in('id',ids)
  const {data:latest}=await supabase.from('messages').select('conversation_id,body,created_at,sender_id').in('conversation_id',ids).order('created_at',{ascending:false})
  const next=ids.map(id=>{
   const row=(chatRows||[]).find(x=>x.id===id)
   const chatMembers=(members||[]).filter(m=>m.conversation_id===id).map(m=>({...((people||[]).find(p=>p.id===m.user_id)||{id:m.user_id,username:'deleted_user',display_name:ru?'Удалённый пользователь':'Deleted user',avatar_url:null}),role:m.role}))
   const isGroup=row?.conversation_type==='group'
   const otherMember=chatMembers.find(m=>m.id!==userId)
   const person=isGroup?{id:null,username:row.title,display_name:row.title|| (ru?'Группа':'Group'),avatar_url:row.avatar_url,isGroup:true}:{...(otherMember||{id:null,username:'deleted_user',display_name:ru?'Удалённый пользователь':'Deleted user',avatar_url:null,deleted:true})}
   return {id,person,isGroup,members:chatMembers,myRole:chatMembers.find(m=>m.id===userId)?.role||'member',last:(latest||[]).find(m=>m.conversation_id===id)}
  }).sort((a,b)=>{const ap=chatPrefs.pinned.includes(a.id)?1:0,bp=chatPrefs.pinned.includes(b.id)?1:0;return bp-ap||((b.last?.created_at||'').localeCompare(a.last?.created_at||''))})
  if(alive)setConversations(next)
  return next
 }
 useEffect(()=>{
  if(!active||!session)return
  let alive=true
  wasAtBottomRef.current=true
  setMessages([]);setPinnedMessages([]);setReplyTarget(null);setSelectedMessageId(null)
  const load=async()=>{
   const {data,error}=await supabase.from('messages').select('id,conversation_id,sender_id,body,created_at,reply_to').eq('conversation_id',active.id).order('created_at',{ascending:false}).limit(200)
   if(alive){
    if(error)say('Не удалось загрузить сообщения','Could not load messages')
    else setMessages((data||[]).reverse())
   }
  }
  load()
  const loadPins=async()=>{const {data,error}=await supabase.from('pinned_messages').select('message_id,conversation_id,pinned_by,created_at').eq('conversation_id',active.id).order('created_at',{ascending:false});if(alive){if(error)say('Не удалось загрузить закреплённые сообщения','Could not load pinned messages');else setPinnedMessages(data||[])}}
  loadPins()
  const channel=supabase.channel('chat-'+active.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'conversation_id=eq.'+active.id},payload=>{if(alive){setMessages(old=>old.some(m=>m.id===payload.new.id)?old:[...old,payload.new]);}}).on('postgres_changes',{event:'*',schema:'public',table:'pinned_messages',filter:'conversation_id=eq.'+active.id},loadPins).subscribe()
  return()=>{alive=false;supabase.removeChannel(channel)}
 },[active?.id,session,chatPrefs.muted])
 useLayoutEffect(()=>{
  if(!active||!wasAtBottomRef.current)return
  const el=messagesRef.current
  if(!el)return
  let frame1=0,frame2=0
  const scrollToLatest=()=>{
   const node=messagesRef.current
   if(node)node.scrollTo({top:node.scrollHeight,behavior:'auto'})
  }
  scrollToLatest()
  frame1=requestAnimationFrame(()=>{
   scrollToLatest()
   frame2=requestAnimationFrame(scrollToLatest)
  })
  const settle=window.setTimeout(scrollToLatest,140)
  return()=>{
   cancelAnimationFrame(frame1)
   cancelAnimationFrame(frame2)
   window.clearTimeout(settle)
  }
 },[active?.id,messages.length])

 // Measure the dock and composer instead of relying on fixed guesses.
 // Recalculate on keyboard animation, viewport changes, orientation and element resizing.
 useEffect(()=>{
  if(!active)return
  const viewport=window.visualViewport
  const root=document.documentElement
  const app=document.querySelector('.app.chat-tab-active')
  const dock=app?.querySelector('.bottomNav')
  const composer=composerRef.current
  const panel=messagesRef.current?.closest('.chatPanel')
  let raf=0
  const updateGeometry=()=>{
   cancelAnimationFrame(raf)
   raf=requestAnimationFrame(()=>{
    const vv=window.visualViewport
    const dockVisible=dock&&getComputedStyle(dock).display!=='none'&&dock.getBoundingClientRect().height>0
    if(dockVisible){
     // Use the layout viewport coordinate system shared by fixed-position
     // elements. VisualViewport.height can be shorter when Safari chrome is
     // visible, which otherwise pushes the composer down into the dock.
     const dockHeight=dock.getBoundingClientRect().height
     // Dock: exactly 12px from the screen bottom.
     // Composer: 12px + measured dock height + 12px gap.
     root.style.setProperty('--sg-chat-composer-bottom',(12+dockHeight+12)+'px')
    }else{
     root.style.setProperty('--sg-chat-composer-bottom','max(12px, env(safe-area-inset-bottom))')
    }
    if(composer)root.style.setProperty('--sg-chat-composer-height',Math.ceil(composer.getBoundingClientRect().height)+'px')
   })
  }
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(updateGeometry):null
  if(dock)observer?.observe(dock)
  if(composer)observer?.observe(composer)
  if(panel)observer?.observe(panel)
  if(app)observer?.observe(app)
  viewport?.addEventListener('resize',updateGeometry)
  viewport?.addEventListener('scroll',updateGeometry)
  window.addEventListener('resize',updateGeometry)
  window.addEventListener('orientationchange',updateGeometry)
  updateGeometry()
  return()=>{
   cancelAnimationFrame(raf)
   observer?.disconnect()
   viewport?.removeEventListener('resize',updateGeometry)
   viewport?.removeEventListener('scroll',updateGeometry)
   window.removeEventListener('resize',updateGeometry)
   window.removeEventListener('orientationchange',updateGeometry)
   root.style.removeProperty('--sg-chat-composer-bottom')
   root.style.removeProperty('--sg-chat-composer-height')
  }
 },[active?.id])
 // Keep the newest message pinned to the visible bottom edge while the
 // iOS keyboard animates and changes the chat viewport/container dimensions.
 useEffect(()=>{
  if(!active)return
  const viewport=window.visualViewport
  let frame1=0,frame2=0,settle1=0,settle2=0
  const scrollToLatest=()=>{
   const node=messagesRef.current
   if(node)node.scrollTop=node.scrollHeight
  }
  const scheduleLatest=()=>{
   cancelAnimationFrame(frame1)
   cancelAnimationFrame(frame2)
   window.clearTimeout(settle1)
   window.clearTimeout(settle2)
   frame1=requestAnimationFrame(()=>{
    scrollToLatest()
    frame2=requestAnimationFrame(scrollToLatest)
   })
   // Safari may finish resizing its visual viewport after the resize event.
   settle1=window.setTimeout(scrollToLatest,120)
   settle2=window.setTimeout(scrollToLatest,320)
  }
  const onFocusChange=(event)=>{
   if(event.target?.closest?.('.chatComposer'))scheduleLatest()
  }
  const node=messagesRef.current
  const composer=node?.parentElement?.querySelector?.('.chatComposer')
  const panel=node?.closest?.('.chatPanel')
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(scheduleLatest):null
  if(node)observer?.observe(node)
  if(composer)observer?.observe(composer)
  if(panel)observer?.observe(panel)
  viewport?.addEventListener('resize',scheduleLatest)
  viewport?.addEventListener('scroll',scheduleLatest)
  window.addEventListener('resize',scheduleLatest)
  window.addEventListener('orientationchange',scheduleLatest)
  document.addEventListener('focusin',onFocusChange,true)
  document.addEventListener('focusout',scheduleLatest,true)
  scheduleLatest()
  return()=>{
   cancelAnimationFrame(frame1)
   cancelAnimationFrame(frame2)
   window.clearTimeout(settle1)
   window.clearTimeout(settle2)
   observer?.disconnect()
   viewport?.removeEventListener('resize',scheduleLatest)
   viewport?.removeEventListener('scroll',scheduleLatest)
   window.removeEventListener('resize',scheduleLatest)
   window.removeEventListener('orientationchange',scheduleLatest)
   document.removeEventListener('focusin',onFocusChange,true)
   document.removeEventListener('focusout',scheduleLatest,true)
  }
 },[active?.id])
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
  if(clean===profile?.username){say('Никнейм не изменился.','Username has not changed.');return}
  setSavingProfile(true);setNotice('')
  try{
   const {data,error}=await supabase.from('profiles').update({username:clean,display_name:clean}).eq('id',session.user.id).select('id,username,display_name,avatar_url').single()
   if(error)throw error
   setProfile(data);setUsername(clean)
   say('Никнейм успешно изменён.','Username updated successfully.')
  }catch(error){
   if(error.code==='23505')say('Этот никнейм уже занят. Выбери другой.','That username is already taken. Choose another.')
   else say(error.message||'Не удалось изменить никнейм.','Could not update username.')
  }finally{setSavingProfile(false)}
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
  const confirmed=window.confirm(ru?'Удалить аккаунт SGFood без возможности восстановления? Профиль и аватарка будут удалены, но история переписок останется у собеседников.':'Permanently delete your SGFood account? Your profile and avatar will be deleted, but conversation history will remain for other participants.')
  if(!confirmed)return
  setBusy(true);setNotice('')
  try{
   const {data:sessionData,error:sessionError}=await supabase.auth.getSession()
   const accessToken=sessionData?.session?.access_token
   if(sessionError||!accessToken)throw new Error(ru?'Сессия не найдена. Выйди и войди снова.':'Session not found. Sign out and sign in again.')
   const {data,error}=await supabase.functions.invoke('delete-account',{
    method:'POST',
    body:{},
    headers:{Authorization:`Bearer ${accessToken}`}
   })
   if(error){
    let detail=''
    try{detail=await error.context?.clone?.().json().then(x=>x.error||x.message||'').catch(()=> '')}catch{}
    throw new Error(detail||error.message||'Не удалось удалить аккаунт.')
   }
   if(!data?.success)throw new Error(data?.error||(ru?'Сервер не подтвердил удаление.':'Server did not confirm deletion.'))
   await supabase.auth.signOut()
   setActive(null);setMessages([]);setProfile(null);setSettingsOpen(false)
   say('Аккаунт удалён.','Account deleted.')
  }catch(err){say(err.message||'Не удалось удалить аккаунт.','Could not delete account.')}
  finally{setBusy(false)}
 }
 async function searchUsers(value){
  setQuery(value)
  if(value.trim().length<2){setResults([]);return}
  const {data,error}=await supabase.from('profiles').select('id,username,display_name,avatar_url').ilike('username',value.trim().replace(/[,%()]/g,'')+'%').neq('id',session.user.id).limit(12)
  if(error)say('Ошибка поиска пользователей','User search failed');else setResults(data||[])
 }
 async function createGroup(){
  const title=groupName.trim()
  if(title.length<1||title.length>64){say('Название группы должно содержать от 1 до 64 символов','Group title must contain 1–64 characters');return}
  if(!session?.user?.id){say('Сессия истекла. Войди в аккаунт заново.','Your session expired. Please sign in again.');return}
  setBusy(true);setNotice('')
  try{
   // Create through the authenticated table API so the creator-only INSERT RLS
   // policy is evaluated in the same context as normal client writes.
   const groupId=crypto.randomUUID()
   const {error}=await supabase.from('conversations').insert({
    id:groupId,
    direct_key:'group:'+groupId,
    created_by:session.user.id,
    conversation_type:'group',
    title
   })
   if(error)throw error
   const list=await loadConversations()
   const created=list?.find(item=>item.id===groupId)
   if(!created)throw new Error('Группа создана, но не появилась в списке. Обнови список чатов.')
   setActive(created);setMessages([]);setGroupComposer(false);setGroupName('');setResults([]);setQuery('');setFriendsOpen(false)
   say('Группа создана. Теперь пригласи участников.','Group created. Now invite participants.')
  }catch(error){console.error('SGFood group creation failed:',error);say(error?.message||'Не удалось создать группу. Попробуй ещё раз.','Could not create group. Please try again.')}
  finally{setBusy(false)}
 }
 async function addGroupMember(person){
  setBusy(true)
  const {error}=await supabase.from('group_invitations').insert({conversation_id:active.id,invitee_id:person.id,invited_by:session.user.id})
  if(error){say(error.code==='23505'?'Приглашение уже отправлено или пользователь уже в группе':error.message,error.code==='23505'?'Invitation already sent or user is already a member':error.message);setBusy(false);return}
  setResults([]);setQuery('');say('Приглашение отправлено','Invitation sent');setBusy(false)
 }
 async function leaveGroup(userId=session.user.id){
  if(userId===session.user.id&&!window.confirm(ru?'Покинуть эту группу?':'Leave this group?'))return
  setBusy(true);const groupId=active.id
  const {error}=await supabase.from('conversation_members').delete().eq('conversation_id',groupId).eq('user_id',userId)
  if(error){say(error.message,'Could not update group members');setBusy(false);return}
  if(userId===session.user.id){setActive(null);setMessages([]);setGroupInfoOpen(false)}
  else {const list=await loadConversations();setActive(list.find(x=>x.id===groupId)||active)}
  await loadConversations();setBusy(false)
 }
 async function renameGroup(value){
  const title=value.trim();if(!title||title.length>64)return
  const {error}=await supabase.from('conversations').update({title}).eq('id',active.id)
  if(error){say(error.message,'Could not rename group');return}
  const list=await loadConversations();setActive(list.find(x=>x.id===active.id)||active)
 }
 async function startChat(person){
  setBusy(true);const {data,error}=await supabase.rpc('start_direct_conversation',{other_user_id:person.id})
  if(error){say(error.message,'Could not start chat');setBusy(false);return}
  const list=await loadConversations();setActive(list.find(x=>x.id===data)||{id:data,person});setMessages([]);setResults([]);setQuery('');setBusy(false)
 }
 async function sendMessage(e){
  e?.preventDefault()
  const body=draft.trim()
  if(!body||!active||!session)return
  setDraft('')
  const {error}=await supabase.from('messages').insert({conversation_id:active.id,sender_id:session.user.id,body,reply_to:replyTarget?.id||null})
  if(error){setDraft(body);say(error.message||'Не удалось отправить сообщение','Message could not be sent')}
  else {setReplyTarget(null);setSelectedMessageId(null);loadConversations()}
 }
 function beginPinnedBannerLongPress(){
  pinnedBannerLongPressed.current=false
  if(pinnedBannerPressTimer.current)window.clearTimeout(pinnedBannerPressTimer.current)
  pinnedBannerPressTimer.current=window.setTimeout(()=>{pinnedBannerLongPressed.current=true;setPinnedBannerActionsOpen(true);if(navigator.vibrate)navigator.vibrate(12)},480)
 }
 function cancelPinnedBannerLongPress(){if(pinnedBannerPressTimer.current)window.clearTimeout(pinnedBannerPressTimer.current);pinnedBannerPressTimer.current=null}
 async function unpinPinnedMessage(pin){
  const {error}=await supabase.from('pinned_messages').delete().eq('message_id',pin.message_id).eq('conversation_id',active.id)
  if(error){say(error.message,'Could not unpin message');return}
  const {data}=await supabase.from('pinned_messages').select('message_id,conversation_id,pinned_by,created_at').eq('conversation_id',active.id).order('created_at',{ascending:false})
  setPinnedMessages(data||[]);setPinnedBannerActionsOpen(false);setSelectedMessageId(null)
  say('Сообщение откреплено','Message unpinned')
 }
 async function pinMessage(message){
  const existing=pinnedMessages.find(p=>p.message_id===message.id)
  const result=existing
   ?await supabase.from('pinned_messages').delete().eq('message_id',message.id).eq('conversation_id',active.id)
   :await supabase.from('pinned_messages').insert({message_id:message.id,conversation_id:active.id,pinned_by:session.user.id})
  if(result.error){say(result.error.message,'Could not update pinned messages');return}
  const {data}=await supabase.from('pinned_messages').select('message_id,conversation_id,pinned_by,created_at').eq('conversation_id',active.id).order('created_at',{ascending:false})
  setPinnedMessages(data||[]);setSelectedMessageId(null);say(existing?'Сообщение откреплено':'Сообщение закреплено',existing?'Message unpinned':'Message pinned')
 }
 function jumpToMessage(messageId){
  const node=[...(messagesRef.current?.querySelectorAll('[data-message-id]')||[])].find(el=>el.dataset.messageId===String(messageId))
  node?.scrollIntoView({behavior:'smooth',block:'center'})
 }
 async function uploadGroupAvatar(event){
  const file=event.target.files?.[0];event.target.value='';if(!file)return
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){say('Выбери JPG, PNG или WebP.','Choose a JPG, PNG or WebP image.');return}
  if(file.size>2*1024*1024){say('Размер изображения не должен превышать 2 МБ.','Image must be 2 MB or smaller.');return}
  setBusy(true);const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';const path=session.user.id+'/groups/'+active.id+'/avatar.'+ext
  const {error:uploadError}=await supabase.storage.from('avatars').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'})
  if(uploadError){say(uploadError.message,'Could not upload group avatar');setBusy(false);return}
  const {data}=supabase.storage.from('avatars').getPublicUrl(path);const avatar_url=data.publicUrl+'?v='+Date.now()
  const {error}=await supabase.from('conversations').update({avatar_url}).eq('id',active.id)
  if(error){say(error.message,'Could not save group avatar');setBusy(false);return}
  const updated={...active,person:{...active.person,avatar_url}}
  setActive(updated);const list=await loadConversations();setConversations(list||[]);setBusy(false);say('Аватар группы обновлён.','Group avatar updated.')
 }
 async function signOut(){await supabase.auth.signOut();setActive(null);setMessages([]);setSettingsOpen(false)}
 async function enableChatNotifications(){if(!('Notification'in window)){say('Браузер не поддерживает уведомления','Notifications are not supported');return}const permission=await Notification.requestPermission();say(permission==='granted'?'Уведомления о сообщениях включены':'Разрешение на уведомления не получено',permission==='granted'?'Message notifications enabled':'Notification permission was not granted')}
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
 return <section className={'chatPanel '+(active?'chatPanelHasConversation':'')} style={{'--sg-chat-message-scale':chatPrefs.messageScale??1,'--sg-chat-mine-bg':chatPrefs.appearance?.mineBg||undefined,'--sg-chat-mine-text':chatPrefs.appearance?.mineText||undefined,'--sg-chat-theirs-bg':chatPrefs.appearance?.theirsBg||undefined,'--sg-chat-theirs-text':chatPrefs.appearance?.theirsText||undefined}}>
  {!active&&<MusicPlayer language={language} user={session.user}/>}
  {active?<div className="chatConversationFullscreen"
    onTouchStart={e=>{const t=e.touches[0];swipeStartRef.current={x:t.clientX,y:t.clientY}}}
    onTouchEnd={e=>{const start=swipeStartRef.current;swipeStartRef.current=null;if(!start)return;const t=e.changedTouches[0];const dx=t.clientX-start.x,dy=t.clientY-start.y;if(dx>90&&Math.abs(dx)>Math.abs(dy)*1.25)setActive(null)}}
    onTouchCancel={()=>{swipeStartRef.current=null}}>
   <div className="chatConversationTopbar"><button className="chatBack" onClick={()=>{setActive(null);setGroupInfoOpen(false)}} aria-label={ru?'Назад к списку':'Back to conversations'}><ArrowLeft size={21}/></button><Avatar url={active.person?.avatar_url} size={40} isGroup={active.isGroup}/><div className="chatConversationIdentity"><b>{active.person?.display_name||active.person?.username||'Пользователь'}</b><small>{active.isGroup?(ru?`${active.members?.length||0} участников`:`${active.members?.length||0} members`):'@'+(active.person?.username||'')}</small></div>{active.isGroup&&<button className="chatIconButton" onClick={()=>{setGroupInfoOpen(v=>!v);setQuery('');setResults([])}} aria-label={ru?'Участники и приглашения':'Members and invitations'}><Users size={18}/></button>}</div>
   {active.isGroup&&groupInfoOpen?<div className="sgGroupInfo"><div className="sgGroupInfoTitle"><b>{ru?'Участники группы':'Group members'}</b><button className="chatIconButton" onClick={()=>setGroupInfoOpen(false)}><X size={17}/></button></div>{active.myRole==='owner'&&<><label className="sgGroupRename">{ru?'Название группы':'Group name'}<input key={active.person?.display_name} defaultValue={active.person?.display_name||''} maxLength={64} onBlur={e=>{if(e.target.value!==active.person?.display_name)renameGroup(e.target.value)}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></label><label className="chatSettingsButton sgGroupAvatarUpload"><Camera size={16}/>{ru?'Изменить фото группы':'Change group photo'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadGroupAvatar} disabled={busy}/></label></>}<div className="sgGroupMembers">{(active.members||[]).map(m=><div className="sgGroupMember" key={m.id}><Avatar url={m.avatar_url} size={34}/><span><b>{m.display_name||m.username}</b><small>@{m.username}</small></span>{m.role==='owner'?<span className="sgGroupAdmin"><Crown size={15}/>{ru?'Администратор':'Admin'}</span>:active.myRole==='owner'?<button className="sgGroupRemove" onClick={()=>leaveGroup(m.id)} disabled={busy}>{ru?'Удалить':'Remove'}</button>:null}</div>)}</div>{active.myRole==='owner'&&<div className="sgGroupAdd"><b>{ru?'Пригласить участников':'Invite members'}</b><small>{ru?'Отправляй приглашения. Пользователь появится в группе только после принятия.':'Send invitations. A user joins the group only after accepting.'}</small><div className="chatSearch"><Search size={16}/><input value={query} onChange={e=>searchUsers(e.target.value)} placeholder={ru?'Найти по никнейму…':'Find by username…'}/></div>{results.filter(p=>!(active.members||[]).some(m=>m.id===p.id)).map(p=><button className="sgGroupSearchResult" key={p.id} onClick={()=>addGroupMember(p)} disabled={busy}><Avatar url={p.avatar_url}/><span>{p.display_name||p.username}<small>@{p.username}</small></span><UserPlus size={17}/>{ru?'Пригласить':'Invite'}</button>)}</div>}<button className="chatSettingsButton danger" onClick={()=>leaveGroup()} disabled={busy}>{ru?'Покинуть группу':'Leave group'}</button></div>:<>
   {pinnedMessages.length>0&&<div className="sgPinnedArea"><button className="sgPinnedBanner" onPointerDown={beginPinnedBannerLongPress} onPointerUp={cancelPinnedBannerLongPress} onPointerLeave={cancelPinnedBannerLongPress} onPointerCancel={cancelPinnedBannerLongPress} onContextMenu={e=>{e.preventDefault();cancelPinnedBannerLongPress();setPinnedBannerActionsOpen(true)}} onClick={()=>{if(pinnedBannerLongPressed.current){pinnedBannerLongPressed.current=false;return}if(pinnedBannerActionsOpen){setPinnedBannerActionsOpen(false);return}jumpToMessage(pinnedMessages[0].message_id)}}><Pin size={15}/><span><b>{ru?'Закреплённое сообщение':'Pinned message'}</b><small>{messages.find(m=>m.id===pinnedMessages[0].message_id)?.body|| (ru?'Перейти к сообщению':'Jump to message')}</small></span></button>{pinnedBannerActionsOpen&&<div className="sgPinnedActions"><button onClick={()=>jumpToMessage(pinnedMessages[0].message_id)}><MessageCircle size={14}/>{ru?'Перейти':'Go to message'}</button><button onClick={()=>unpinPinnedMessage(pinnedMessages[0])}><Pin size={14}/>{ru?'Открепить':'Unpin'}</button><button onClick={()=>setPinnedBannerActionsOpen(false)}><X size={14}/>{ru?'Закрыть':'Close'}</button></div>}</div>}
   <div className="chatMessages" ref={messagesRef} onClick={e=>{if(!e.target.closest('.chatMessageWrap'))setSelectedMessageId(null)}} onScroll={e=>{const node=e.currentTarget;wasAtBottomRef.current=node.scrollHeight-node.scrollTop-node.clientHeight<80}}>{messages.map(m=>{const reply=messages.find(x=>x.id===m.reply_to);const isPinned=pinnedMessages.some(p=>p.message_id===m.id);const selected=selectedMessageId===m.id;return <div key={m.id} data-message-id={m.id} className={'chatMessageWrap '+(m.sender_id===session.user.id?'mine':'theirs')+(selected?' isActionsVisible':'')}><div className={'chatBubble '+(m.sender_id===session.user.id?'mine':'theirs')} onPointerDown={e=>{if(e.pointerType==='mouse'&&e.button!==0)return;beginMessageLongPress(m)}} onPointerUp={handleMessagePointerUp} onPointerLeave={cancelMessageLongPress} onPointerCancel={cancelMessageLongPress} onContextMenu={e=>{e.preventDefault();cancelMessageLongPress();setSelectedMessageId(m.id)}} onClick={()=>{if(messageLongPressed.current){messageLongPressed.current=false;return}if(selected)setSelectedMessageId(null)}}>{active.isGroup&&m.sender_id!==session.user.id&&<small className="sgGroupSender">{active.members?.find(x=>x.id===m.sender_id)?.display_name||active.members?.find(x=>x.id===m.sender_id)?.username||'Участник'}</small>}{reply&&<button className="sgReplyQuote" onClick={e=>{e.stopPropagation();jumpToMessage(reply.id)}}><b>{ru?'Ответ на сообщение':'Reply to'}</b><span>{reply.body}</span></button>}<span>{m.body}</span><small>{new Date(m.created_at).toLocaleTimeString(ru?'ru-RU':'en-GB',{hour:'2-digit',minute:'2-digit'})}</small></div><div className="sgMessageActions"><button onClick={()=>{setReplyTarget(m);setSelectedMessageId(null)}}><MessageCircle size={14}/>{ru?'Ответить':'Reply'}</button>{(!active.isGroup||active.myRole==='owner')&&<button onClick={()=>pinMessage(m)}><Pin size={14}/>{isPinned?(ru?'Открепить':'Unpin'):(ru?'Закрепить':'Pin')}</button>}</div></div>})}</div>
   <form className="chatComposer" ref={composerRef} onSubmit={sendMessage}>{replyTarget&&<div className="sgReplyComposer"><span><b>{ru?'Ответ на сообщение':'Replying to'}</b><small>{replyTarget.body}</small></span><button type="button" onClick={()=>setReplyTarget(null)} aria-label={ru?'Отменить ответ':'Cancel reply'}><X size={15}/></button></div>}<div className="sgComposerRow"><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder={ru?'Сообщение…':'Message…'} maxLength="4000"/><button className="primary" disabled={!draft.trim()} aria-label={ru?'Отправить':'Send'}><Send size={17}/></button></div></form>
   </>}
  </div>:<>
    <div className="chatTitleRow"><div><h2>{ru?'Сообщения':'Messages'}</h2><small>@{profile?.username||session.user.email}</small></div><button className="chatIconButton" onClick={()=>loadConversations()} aria-label={ru?'Обновить':'Refresh'} title={ru?'Обновить список чатов':'Refresh conversations'}><RefreshCw size={17}/></button><button className="chatIconButton" onClick={()=>{setFriendsOpen(true);setSettingsOpen(false);setGroupComposer(true);setGroupName('');setQuery('');setResults([])}} aria-label={ru?'Создать группу':'Create group'} title={ru?'Создать группу':'Create group'}><UserPlus size={18}/></button><button className={'chatIconButton '+(friendsOpen?'selected':'')} onClick={()=>{setFriendsOpen(v=>!v);setSettingsOpen(false);setGroupComposer(false);setQuery('');setResults([])}} aria-label={ru?'Группы и собеседники':'Groups and contacts'} title={ru?'Группы и собеседники':'Groups and contacts'}><Users size={18}/></button><button className="chatIconButton" onClick={()=>{setSettingsOpen(v=>!v);setUsername(profile?.username||'');setAppearanceDraft({...defaultChatColors,...(chatPrefs.appearance||{})});setFriendsOpen(false)}} aria-label={ru?'Настройки чата':'Chat settings'}><Settings size={18}/></button></div>
   {chatOptions?<div className="chatSettingsView chatConversationSettings"><div className="chatSettingsHeading"><div><h3>{ru?'Настройки переписки':'Conversation settings'}</h3><small>{chatOptions.person?.display_name||chatOptions.person?.username}</small></div><button className="chatIconButton" onClick={()=>setChatOptions(null)}><X size={18}/></button></div><button className="chatSettingsButton" onClick={()=>togglePinned(chatOptions)}><Pin size={17}/>{chatPrefs.pinned.includes(chatOptions.id)?(ru?'Открепить чат':'Unpin chat'):(ru?'Закрепить чат':'Pin chat')}</button><button className="chatSettingsButton" onClick={()=>toggleMuted(chatOptions)}>{chatPrefs.muted.includes(chatOptions.id)?<Bell size={17}/>:<BellOff size={17}/>}{chatPrefs.muted.includes(chatOptions.id)?(ru?'Включить уведомления':'Enable notifications'):(ru?'Отключить уведомления':'Mute notifications')}</button><button className="chatSettingsButton danger" onClick={()=>removeChat(chatOptions)}><Trash size={17}/>{ru?'Удалить чат и убрать из друзей':'Delete chat and remove friend'}</button><small className="chatSettingsHint">{ru?'Чат исчезнет только из твоего списка. История у собеседника сохранится.':'The chat is removed only from your list. The other participant keeps their history.'}</small></div>:settingsOpen?<div className="chatSettingsView">
    <div className="chatSettingsHeading"><div><h3>{ru?'Настройки аккаунта':'Account settings'}</h3><small>{ru?'Профиль сообщества SGFood':'SGFood community profile'}</small></div><button className="chatIconButton" onClick={()=>setSettingsOpen(false)} aria-label={ru?'Закрыть настройки':'Close settings'}><X size={18}/></button></div>
    <div className="chatAccount">
     <Avatar url={profile.avatar_url} size={58}/>
     <div className="chatAccountInfo"><b>{profile.display_name||profile.username}</b><small>@{profile.username}</small></div>
    </div>
    <form className="chatForm chatUsernameForm" onSubmit={saveUsername}>
     <label>{ru?'Изменить никнейм':'Change username'}<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="например, alex_22" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} required/></label>
     <small>{ru?'3–20 символов: латинские буквы, цифры и _. Никнейм должен быть свободен.':'3–20 characters: letters, numbers and _. The username must be available.'}</small>
     <button type="submit" className="chatSettingsButton" disabled={savingProfile||busy}>{savingProfile?(ru?'Сохраняем…':'Saving…'):(ru?'Сохранить никнейм':'Save username')}</button>
    </form>
    <div className="chatMessageSize">
     <div className="chatAppearanceHeading"><b>{ru?'Размер сообщений':'Message size'}</b><small>{ru?'Измени масштаб сообщений. Пример ниже обновляется сразу.':'Adjust message size. The preview below updates instantly.'}</small></div>
     <label className="chatMessageSizeControl"><span>{ru?'Меньше':'Smaller'}</span><input type="range" min="0.8" max="1.3" step="0.05" value={chatPrefs.messageScale??1} onChange={e=>updateMessageScale(e.target.value)}/><span>{ru?'Больше':'Larger'}</span></label>
     <div className="chatMessagePreview" style={{'--sg-chat-message-scale':chatPrefs.messageScale??1}}>
      <div className="chatBubble theirs"><span>{ru?'Привет! Как дела?':'Hi! How are you?'}</span><small>12:30</small></div>
      <div className="chatBubble mine"><span>{ru?'Всё отлично, спасибо!':'Doing great, thanks!'}</span><small>12:31</small></div>
     </div>
    </div>
    <div className="chatAppearance">
     <div className="chatAppearanceHeading"><b>{ru?'Оформление сообщений':'Message appearance'}</b><small>{ru?'Выбери цвета и нажми кнопку сохранения.':'Choose your colors, then tap Save.'}</small></div>
     <div className="chatPalettePresets">
      <button type="button" onClick={()=>applyChatPalette(defaultChatColors)}>{ru?'Стандартная':'Default'}</button>
      <button type="button" onClick={()=>applyChatPalette({mineBg:'#087477',mineText:'#ffffff',theirsBg:'#eee5d7',theirsText:'#21484a'})}>{ru?'Тёплая':'Warm'}</button>
      <button type="button" onClick={()=>applyChatPalette({mineBg:'#7561b5',mineText:'#ffffff',theirsBg:'#eee9fa',theirsText:'#30264a'})}>{ru?'Лавандовая':'Lavender'}</button>
     </div>
     <div className="chatColorGroup">
      <b>{ru?'Мои сообщения':'My messages'}</b>
      <label>{ru?'Фон':'Background'}<input type="color" value={appearanceDraft.mineBg||defaultChatColors.mineBg} onChange={e=>updateChatColor('mineBg',e.target.value)}/></label>
      <label>{ru?'Текст':'Text'}<input type="color" value={appearanceDraft.mineText||defaultChatColors.mineText} onChange={e=>updateChatColor('mineText',e.target.value)}/></label>
     </div>
     <div className="chatColorGroup">
      <b>{ru?'Сообщения собеседника':"Other person's messages"}</b>
      <label>{ru?'Фон':'Background'}<input type="color" value={appearanceDraft.theirsBg||defaultChatColors.theirsBg} onChange={e=>updateChatColor('theirsBg',e.target.value)}/></label>
      <label>{ru?'Текст':'Text'}<input type="color" value={appearanceDraft.theirsText||defaultChatColors.theirsText} onChange={e=>updateChatColor('theirsText',e.target.value)}/></label>
     </div>
     <div className="chatAppearanceActions"><button type="button" className="chatSettingsButton" onClick={resetChatColors}>{ru?'Стандартные цвета':'Default colors'}</button><button type="button" className="chatSettingsButton chatAppearanceSave" onClick={saveChatAppearance}>{ru?'Сохранить цвета':'Save colors'}</button></div>
    </div>
    <div className="chatSettingsActions">
     <button className="chatSettingsButton" onClick={enableChatNotifications}><Bell size={17}/>{ru?'Разрешить уведомления о сообщениях':'Enable message notifications'}</button>
     <label className="chatSettingsButton"><Camera size={17}/>{ru?'Установить / изменить аватарку':'Set / change avatar'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadAvatar} disabled={busy}/></label>
     {profile.avatar_url&&<button className="chatSettingsButton" onClick={removeAvatar} disabled={busy}><Trash2 size={16}/>{ru?'Удалить аватарку':'Remove avatar'}</button>}
     <small className="chatSettingsHint">{ru?'JPG, PNG или WebP · до 2 МБ':'JPG, PNG or WebP · up to 2 MB'}</small>
     <button className="chatSettingsButton" onClick={signOut}><LogOut size={16}/>{ru?'Выйти из аккаунта':'Sign out'}</button>
     <button className="chatSettingsButton danger" onClick={deleteAccount} disabled={busy}><UserX size={16}/>{ru?'Удалить аккаунт':'Delete account'}</button>
    </div>
   </div>:<>
   {groupInvitations.length>0&&<div className="sgGroupInvitations"><b>{ru?'Приглашения в группы':'Group invitations'} · {groupInvitations.length}</b>{groupInvitations.map(invite=><div className="sgGroupInvitation" key={invite.id}><Avatar url={invite.group?.avatar_url} isGroup size={38}/><span><b>{invite.group?.title|| (ru?'Группа':'Group')}</b><small>{ru?'От':'From'} @{invite.inviter?.username||'user'}</small></span><button onClick={()=>acceptGroupInvitation(invite)} disabled={busy}>{ru?'Принять':'Accept'}</button><button className="secondary" onClick={()=>declineGroupInvitation(invite)} disabled={busy}>{ru?'Отклонить':'Decline'}</button></div>)}</div>}
   {friendsOpen&&<div className="chatFriendsHeading"><Users size={17}/><b>{ru?'Группы и собеседники':'Groups and contacts'}</b><small>{conversations.length}</small><button className="sgCreateGroupToggle" onClick={()=>{setGroupComposer(v=>!v);setGroupName('');setQuery('');setResults([])}}><UserPlus size={15}/>{ru?'Создать группу':'Create group'}</button></div>}
   {groupComposer&&<div className="sgGroupComposer"><label>{ru?'Название группы':'Group name'}<input value={groupName} onChange={e=>setGroupName(e.target.value)} maxLength={64} placeholder={ru?'Например, наша команда':'For example, our team'}/></label><small>{ru?'Группа будет создана только для тебя. Чтобы другие участники попали в общий чат, отправь им приглашения после создания.':'The group is created for you only. Invite others after creation so they can join the shared chat.'}</small><button className="primary full" onClick={createGroup} disabled={busy||!groupName.trim()}>{busy?(ru?'Создаём…':'Creating…'):(ru?'Создать группу':'Create group')}</button></div>}
   <div className="chatSearch"><Search size={17}/><input value={query} onChange={e=>searchUsers(e.target.value)} placeholder={ru?'Найти по никнейму…':'Find by username…'}/></div>
   {results.length>0&&<div className="chatResults">{results.map(p=><button key={p.id} onClick={()=>startChat(p)} disabled={busy}><Avatar url={p.avatar_url}/><span><b>{p.display_name||p.username}</b><small>@{p.username}</small></span><MessageCircle size={17}/></button>)}</div>}
   <div className="chatList">{[...conversations].sort((a,b)=>Number(chatPrefs.pinned.includes(b.id))-Number(chatPrefs.pinned.includes(a.id))||((b.last?.created_at||'').localeCompare(a.last?.created_at||''))).map(c=><button key={c.id} className={'chatListItem '+(pressingId===c.id?'isPressing':'')} onPointerDown={e=>{if(e.pointerType==="mouse"&&e.button!==0)return;beginLongPress(c)}} onPointerUp={cancelLongPress} onPointerLeave={cancelLongPress} onPointerCancel={cancelLongPress} onSelect={e=>e.preventDefault()} onContextMenu={e=>{e.preventDefault();cancelLongPress();setChatOptions(c)}} draggable={false} onClick={()=>openChatFromList(c)}><Avatar url={c.person?.avatar_url} isGroup={c.isGroup}/><span><b>{c.person?.display_name||c.person?.username||'Пользователь'} {c.isGroup&&<Users size={12}/>} {chatPrefs.pinned.includes(c.id)&&<Pin size={12} className="chatPinnedMark"/>}</b><small>{c.last?.body|| (ru?'Нет сообщений':'No messages')}</small></span><span className="chatItemMeta">{chatPrefs.muted.includes(c.id)&&<BellOff size={13}/>}<small>{c.last?.created_at?new Date(c.last.created_at).toLocaleDateString(ru?'ru-RU':'en-GB'):' '}</small></span></button>)}</div>
   {!conversations.length&&(friendsOpen||!results.length)&&<div className="chatEmpty"><MessageCircle size={28}/><b>{ru?'Пока нет переписок':'No conversations yet'}</b><p>{ru?'Найди пользователя по никнейму выше, чтобы начать общение.':'Search for a username above to start a conversation.'}</p></div>}
   </>}
  </>}
  {notice&&<p className="chatNotice">{notice}</p>}
 </section>
}

import React,{useEffect,useMemo,useRef,useState} from 'react'
import {supabase} from './supabase'
import {Music2,Play,Pause,SkipBack,SkipForward,Volume2,VolumeX,Upload,ListMusic,Trash2,X,ChevronDown} from 'lucide-react'

const MAX_FILE_SIZE=6*1024*1024
const TOTAL_LIMIT=150*1024*1024
const MIME_EXT={
 'audio/mpeg':'mp3',
 'audio/mp4':'m4a',
 'audio/aac':'aac',
 'audio/wav':'wav',
 'audio/x-wav':'wav'
}
const formatTime=value=>{
 const seconds=Math.max(0,Math.floor(Number(value)||0))
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
const currentPosition=state=>{
 if(!state)return 0
 const base=Math.max(0,Number(state.position_ms)||0)
 return state.is_playing?base+Math.max(0,Date.now()-new Date(state.updated_at).getTime()):base
}

export default function MusicPlayer({language='ru',user}){
 const ru=language==='ru'
 const [tracks,setTracks]=useState([])
 const [playback,setPlayback]=useState(null)
 const [signedUrl,setSignedUrl]=useState('')
 const [audioEnabled,setAudioEnabled]=useState(false)
 const [expanded,setExpanded]=useState(false)
 const [queueExpanded,setQueueExpanded]=useState(false)
 const [busy,setBusy]=useState(false)
 const [progress,setProgress]=useState(0)
 const [duration,setDuration]=useState(0)
 const [notice,setNotice]=useState('')
 const audioRef=useRef(null)
 const playbackRef=useRef(null)
 const track=useMemo(()=>tracks.find(item=>item.id===playback?.track_id)||null,[tracks,playback?.track_id])
 const usedBytes=useMemo(()=>tracks.reduce((sum,item)=>sum+(Number(item.file_size)||0),0),[tracks])
 const remainingBytes=Math.max(0,TOTAL_LIMIT-usedBytes)

 useEffect(()=>{playbackRef.current=playback},[playback])

 useEffect(()=>{
  let alive=true
  const load=async()=>{
   const [{data:items,error:tracksError},{data:state,error:stateError}]=await Promise.all([
    supabase.from('music_tracks').select('id,title,storage_path,file_size,mime_type,owner_id,created_at').order('created_at',{ascending:true}),
    supabase.from('music_playback').select('*').eq('id',1).maybeSingle()
   ])
   if(!alive)return
   if(tracksError)setNotice(ru?'Не удалось загрузить список музыки':'Could not load music library')
   else setTracks(items||[])
   if(stateError)setNotice(ru?'Не удалось загрузить состояние плеера':'Could not load player state')
   else setPlayback(state)
  }
  load()
  const channel=supabase.channel('sgfood-community-music')
   .on('postgres_changes',{event:'*',schema:'public',table:'music_tracks'},async()=>{
    const {data}=await supabase.from('music_tracks').select('id,title,storage_path,file_size,mime_type,owner_id,created_at').order('created_at',{ascending:true})
    if(alive)setTracks(data||[])
   })
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'music_playback',filter:'id=eq.1'},payload=>{
    if(alive)setPlayback(payload.new)
   }).subscribe()
  return ()=>{
   alive=false
   supabase.removeChannel(channel)
   if(audioRef.current){audioRef.current.pause();audioRef.current.removeAttribute('src');audioRef.current.load()}
  }
 },[user?.id])

 useEffect(()=>{
  let alive=true
  if(!track){setSignedUrl('');return}
  setSignedUrl('')
  supabase.storage.from('community-music').createSignedUrl(track.storage_path,86400).then(({data,error})=>{
   if(!alive)return
   if(error){setSignedUrl('');setNotice(ru?'Не удалось открыть аудиофайл':'Could not open audio file')}
   else setSignedUrl(data?.signedUrl||'')
  })
  return()=>{alive=false}
 },[track?.id,track?.storage_path,ru])

 useEffect(()=>{
  const audio=audioRef.current
  if(!audio)return
  if(!playback?.track_id||!signedUrl){audio.pause();return}
  const target=currentPosition(playback)/1000
  const apply=()=>{
   if(Number.isFinite(audio.duration)&&audio.duration>0){
    audio.currentTime=Math.min(target,Math.max(0,audio.duration-0.15))
    setDuration(audio.duration)
    setProgress(audio.currentTime)
   }
   if(audioEnabled&&playback.is_playing)audio.play().catch(()=>{setAudioEnabled(false);setNotice(ru?'Нажми «Включить звук» на этом устройстве':'Tap “Enable sound” on this device')})
   else audio.pause()
  }
  if(audio.src!==signedUrl){audio.src=signedUrl;audio.load()}
  if(audio.readyState>=1)apply()
  else audio.addEventListener('loadedmetadata',apply,{once:true})
  return()=>audio.removeEventListener('loadedmetadata',apply)
 },[playback?.track_id,playback?.position_ms,playback?.updated_at,playback?.is_playing,signedUrl,audioEnabled,ru])

 useEffect(()=>{
  if(!playback?.is_playing)return
  const timer=window.setInterval(()=>{
   const audio=audioRef.current
   if(audio&&audioEnabled&&Number.isFinite(audio.currentTime))setProgress(audio.currentTime)
   else setProgress(currentPosition(playbackRef.current)/1000)
  },500)
  return()=>window.clearInterval(timer)
 },[playback?.is_playing,audioEnabled])

 async function updatePlayback(values){
  const payload={...values,updated_at:new Date().toISOString(),updated_by:user.id}
  const {data,error}=await supabase.from('music_playback').update(payload).eq('id',1).select('*').single()
  if(error){setNotice(error.message|| (ru?'Не удалось обновить плеер':'Could not update player'));return false}
  setPlayback(data)
  return true
 }

 async function toggleSharedPlayback(){
  if(!track){
   if(!tracks.length){setNotice(ru?'Сначала добавь первый трек':'Upload the first track');return}
   await updatePlayback({track_id:tracks[0].id,position_ms:0,is_playing:true})
   return
  }
  const position=currentPosition(playback)
  if(playback.is_playing)await updatePlayback({track_id:track.id,position_ms:position,is_playing:false})
  else{
   const end=audioRef.current?.duration||0
   await updatePlayback({track_id:track.id,position_ms:end&&position/1000>=end?0:position,is_playing:true})
  }
 }

 async function chooseTrack(item){
  await updatePlayback({track_id:item.id,position_ms:0,is_playing:true})
 }

 async function skipTrack(direction){
  if(!tracks.length)return
  const index=tracks.findIndex(item=>item.id===playback?.track_id)
  const nextIndex=index<0?(direction>0?0:tracks.length-1):(index+direction+tracks.length)%tracks.length
  await chooseTrack(tracks[nextIndex])
 }

 function enableLocalSound(){
  const audio=audioRef.current
  setAudioEnabled(true)
  if(!audio||!signedUrl)return
  if(audio.src!==signedUrl){audio.src=signedUrl;audio.load()}
  const target=currentPosition(playbackRef.current)/1000
  const start=()=>{
   if(Number.isFinite(audio.duration)&&audio.duration>0)audio.currentTime=Math.min(target,Math.max(0,audio.duration-0.15))
   if(playbackRef.current?.is_playing)audio.play().catch(()=>{setAudioEnabled(false);setNotice(ru?'Разреши воспроизведение звука в браузере':'Allow audio playback in your browser')})
   else{
    audio.muted=true
    const unlock=audio.play()
    if(unlock?.then)unlock.then(()=>{audio.pause();audio.muted=false}).catch(()=>{audio.muted=false})
    else{audio.pause();audio.muted=false}
   }
  }
  if(audio.readyState>=1)start()
  else audio.addEventListener('loadedmetadata',start,{once:true})
 }

 function disableLocalSound(){
  audioRef.current?.pause()
  setAudioEnabled(false)
 }

 async function uploadTrack(event){
  const file=event.target.files?.[0]
  event.target.value=''
  if(!file)return
  const mime=file.type||''
  const ext=MIME_EXT[mime]
  if(!ext){setNotice(ru?'Поддерживаются MP3, M4A, AAC и WAV':'Supported formats: MP3, M4A, AAC and WAV');return}
  if(file.size>MAX_FILE_SIZE){setNotice(ru?'Файл больше 6 МБ':'File is larger than 6 MB');return}
  if(file.size>remainingBytes){setNotice(ru?'Недостаточно места в общей музыкальной библиотеке':'Not enough space in the shared music library');return}
  setBusy(true);setNotice('')
  const id=window.crypto?.randomUUID?.()||('track-'+Date.now()+'-'+Math.random().toString(36).slice(2))
  const path=user.id+'/'+id+'.'+ext
  const {error:uploadError}=await supabase.storage.from('community-music').upload(path,file,{contentType:mime,upsert:false,cacheControl:'3600'})
  if(uploadError){setNotice(uploadError.message);setBusy(false);return}
  const title=file.name.replace(/\.[^.]+$/,'').trim().slice(0,120)||file.name
  const {data,error}=await supabase.from('music_tracks').insert({title,storage_path:path,file_size:file.size,mime_type:mime,owner_id:user.id}).select('*').single()
  if(error){
   await supabase.storage.from('community-music').remove([path])
   setNotice(error.message.includes('MUSIC_STORAGE_LIMIT')?(ru?'Общий лимит 150 МБ уже исчерпан':'The 150 MB shared limit has been reached'):error.message)
  }else{
   setTracks(old=>[...old,data].sort((a,b)=>a.created_at.localeCompare(b.created_at)))
   setNotice(ru?'Трек добавлен в общую библиотеку':'Track added to the shared library')
   if(!playbackRef.current?.track_id)await updatePlayback({track_id:data.id,position_ms:0,is_playing:false})
  }
  setBusy(false)
 }

 async function removeTrack(item){
  if(item.owner_id!==user.id){setNotice(ru?'Удалять можно только свои треки':'You can only remove your own tracks');return}
  setBusy(true)
  if(playbackRef.current?.track_id===item.id)await updatePlayback({track_id:null,position_ms:0,is_playing:false})
  const {error}=await supabase.from('music_tracks').delete().eq('id',item.id).eq('owner_id',user.id)
  if(error)setNotice(error.message)
  else{
   const {error:storageError}=await supabase.storage.from('community-music').remove([item.storage_path])
   if(storageError)setNotice(ru?'Трек удалён, но файл не удалось очистить из хранилища':'Track removed, but the file could not be cleaned from storage')
   setTracks(old=>old.filter(trackItem=>trackItem.id!==item.id))
  }
  setBusy(false)
 }

 async function publishSeek(){
  const audio=audioRef.current
  if(!audio||!playback?.track_id)return
  await updatePlayback({track_id:playback.track_id,position_ms:Math.round(audio.currentTime*1000),is_playing:playback.is_playing})
 }

 const currentTrackPosition=audioEnabled&&audioRef.current?progress:currentPosition(playback)/1000
 return <div className={`sgMusicPlayer ${expanded?'isExpanded':'isCompact'}`}>
  <audio ref={audioRef} preload="metadata" onTimeUpdate={event=>{setProgress(event.currentTarget.currentTime);if(event.currentTarget.duration)setDuration(event.currentTarget.duration)}} onLoadedMetadata={event=>setDuration(event.currentTarget.duration||0)} onEnded={()=>updatePlayback({track_id:playbackRef.current?.track_id||null,position_ms:0,is_playing:false})}/>
  {!expanded?<div className="sgMusicCompact" role="button" tabIndex={0} aria-label={ru?'Открыть музыкальный плеер':'Open music player'} onClick={()=>setExpanded(true)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setExpanded(true)}}}>
   <div className="sgMusicCompactTitle"><b>{track?.title||(ru?'Музыкальная библиотека':'Music library')}</b><small>{track?(playback?.is_playing?(ru?'Сейчас играет':'Now playing'):(ru?'На паузе':'Paused')):(ru?'Нет выбранного трека':'No track selected')}</small></div>
   <div className="sgMusicCompactControls">
    <button type="button" className="sgMusicCompactButton" onClick={event=>{event.stopPropagation();toggleSharedPlayback()}} disabled={!tracks.length||busy} aria-label={playback?.is_playing?(ru?'Пауза':'Pause'):(ru?'Воспроизвести':'Play')}>{playback?.is_playing?<Pause size={19}/>:<Play size={19}/>}</button>
    <button type="button" className="sgMusicCompactButton" onClick={event=>{event.stopPropagation();audioEnabled?disableLocalSound():enableLocalSound()}} disabled={!track||!signedUrl} aria-label={audioEnabled?(ru?'Выключить звук':'Mute'):(ru?'Включить звук':'Enable sound')}>{audioEnabled?<Volume2 size={19}/>:<VolumeX size={19}/>}</button>
   </div>
  </div>:<>
   <div className="sgMusicExpandedHeading">
    <div className="sgMusicMain">
     <div className="sgMusicIdentity"><span className="sgMusicIcon"><Music2 size={17}/></span><div><small>SGFOOD MUSIC</small><b>{track?.title||(ru?'Музыкальная библиотека':'Music library')}</b><span>{track?(playback?.is_playing?(ru?'Сейчас играет':'Now playing'):(ru?'На паузе':'Paused')):(ru?'Общая музыка сообщества':'Shared community music')}</span></div></div>
     <div className="sgMusicControls">
      <button type="button" onClick={()=>skipTrack(-1)} disabled={!tracks.length||busy} aria-label={ru?'Предыдущий трек':'Previous track'}><SkipBack size={17}/></button>
      <button type="button" className="sgMusicPlay" onClick={toggleSharedPlayback} disabled={!tracks.length||busy} aria-label={playback?.is_playing?(ru?'Пауза':'Pause'):(ru?'Воспроизвести':'Play')}>{playback?.is_playing?<Pause size={18}/>:<Play size={18}/>}</button>
      <button type="button" onClick={()=>skipTrack(1)} disabled={!tracks.length||busy} aria-label={ru?'Следующий трек':'Next track'}><SkipForward size={17}/></button>
     </div>
    </div>
    <button type="button" className="sgMusicCollapse" onClick={()=>{setExpanded(false);setQueueExpanded(false)}} aria-label={ru?'Свернуть плеер':'Collapse player'}><ChevronDown size={18}/></button>
   </div>
   <div className="sgMusicProgress"><span>{formatTime(currentTrackPosition)}</span><input type="range" min="0" max={Math.max(1,duration||1)} step="0.1" value={Math.min(currentTrackPosition,duration||0)} disabled={!track||!duration} onChange={event=>{const value=Number(event.target.value);if(audioRef.current)audioRef.current.currentTime=value;setProgress(value)}} onPointerUp={publishSeek} onTouchEnd={publishSeek}/><span>{formatTime(duration)}</span></div>
   <div className="sgMusicActions">
    <button type="button" className={audioEnabled?'active':''} onClick={audioEnabled?disableLocalSound:enableLocalSound} disabled={!track||!signedUrl}><span>{audioEnabled?<Volume2 size={15}/>:<VolumeX size={15}/>}</span>{audioEnabled?(ru?'Звук включён':'Sound on'):(ru?'Включить звук':'Enable sound')}</button>
    <label className="sgMusicActionButton"><Upload size={15}/>{busy?(ru?'Загрузка…':'Uploading…'):(ru?'Добавить трек':'Add track')}<input type="file" accept=".mp3,.m4a,.aac,.wav,audio/mpeg,audio/mp4,audio/aac,audio/wav" onChange={uploadTrack} disabled={busy}/></label>
    <button type="button" onClick={()=>setQueueExpanded(value=>!value)}><ListMusic size={15}/>{ru?'Очередь':'Queue'} ({tracks.length})</button>
    <span className="sgMusicQuota">{Math.round(usedBytes/1024/1024*10)/10} / 150 {ru?'МБ':'MB'}</span>
   </div>
   {queueExpanded&&<div className="sgMusicPlaylist">
    <div className="sgMusicPlaylistHeading"><b>{ru?'Общая очередь':'Shared queue'}</b><button type="button" onClick={()=>setQueueExpanded(false)} aria-label={ru?'Закрыть':'Close'}><X size={15}/></button></div>
    {!tracks.length&&<p>{ru?'Пока нет загруженных треков.':'No tracks uploaded yet.'}</p>}
    {tracks.map((item,index)=><div className={'sgMusicTrack '+(item.id===playback?.track_id?'current':'')} key={item.id}>
     <button type="button" className="sgMusicTrackSelect" onClick={()=>chooseTrack(item)} disabled={busy}><span>{String(index+1).padStart(2,'0')}</span><b>{item.title}</b><small>{(item.file_size/1024/1024).toFixed(1)} {ru?'МБ':'MB'}</small></button>
     {item.owner_id===user.id&&<button type="button" className="sgMusicDelete" onClick={()=>removeTrack(item)} disabled={busy} aria-label={ru?'Удалить трек':'Remove track'}><Trash2 size={14}/></button>}
    </div>)}
   </div>}
   <small className="sgMusicLegal">{ru?'Загружай только музыку, которую имеешь право распространять.':'Upload only music you have the right to share.'}</small>
   {notice&&<p className="sgMusicNotice" role="status">{notice}</p>}
  </>}
 </div>
}
}

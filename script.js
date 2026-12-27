const $=s=>document.querySelector(s),root=document.documentElement,story=$('#story'),scene=$('.scene'),film=$('#film'),invitation=$('#invitation'),status=$('#film-status');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollKeys=['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
let progress=0,current=0,raf=0;
const music=$('#invitation-music'),soundButton=$('#sound'),autoButton=$('#auto-play'),autoFilm=$('#auto-film');
let autoRAF=0,autoPlaying=false,nativeAuto=false;
let soundIntent=false,autoArmed=true,scrollAttempted=false,gestureStart=null,playRequest=0;
// Sound playback and mobile autoplay fallback.
function syncSound(){
 const playing=!music.paused&&!music.ended&&music.readyState>=2;
 if(playing){soundButton.classList.remove('needs-tap');soundButton.querySelector('.sound-hint').textContent='تشغيل الصوت';}
 soundButton.setAttribute('aria-pressed',String(playing));
 soundButton.setAttribute('aria-label',playing?'إيقاف الموسيقى مؤقتاً':'تشغيل الموسيقى');
 soundButton.title=playing?'إيقاف الموسيقى مؤقتاً':'تشغيل الموسيقى';
}
music.addEventListener('playing',()=>{autoArmed=false;syncSound()});
music.addEventListener('pause',syncSound);
music.addEventListener('ended',()=>{soundIntent=false;syncSound()});
music.addEventListener('error',()=>{soundIntent=false;soundButton.classList.add('needs-tap');soundButton.querySelector('.sound-hint').textContent='إعادة تشغيل الصوت';syncSound()});
function playMusic(){
 if(music.error)music.load();
 if(music.ended)music.currentTime=0;
 music.muted=false;music.volume=1;
 const request=++playRequest;
 soundIntent=true;
 const result=music.play();
 if(result&&typeof result.catch==='function')result.catch(error=>{if(request===playRequest){soundIntent=false;soundButton.classList.add('needs-tap');soundButton.querySelector('.sound-hint').textContent=error.name==='NotAllowedError'?'تشغيل الصوت':'إعادة تشغيل الصوت';syncSound()}});
}
// A real scroll starts the track once. Mobile browsers may require a trusted
// touchend or tap before allowing audible playback; keep that fallback armed.
function startOnScroll(gesture=false){
 if(!autoArmed)return;
 if(!gesture&&scrollAttempted)return;
 scrollAttempted=true;
 playMusic();
}
window.addEventListener('scroll',()=>{if(window.scrollY>2)startOnScroll()},{passive:true});
window.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>2)startOnScroll()},{passive:true});
window.addEventListener('touchstart',e=>{
 if(e.touches.length===1&&!soundButton.contains(e.target))gestureStart={y:e.touches[0].clientY,scroll:window.scrollY};
},{passive:true});
window.addEventListener('touchend',e=>{
 if(gestureStart&&e.changedTouches.length){
   const moved=Math.abs(e.changedTouches[0].clientY-gestureStart.y)>6||Math.abs(window.scrollY-gestureStart.scroll)>2;
   if(moved||story.contains(e.target))startOnScroll(true);
 }
 gestureStart=null;
},{passive:true});
window.addEventListener('touchcancel',()=>{gestureStart=null},{passive:true});
window.addEventListener('click',e=>{
 if(!soundButton.contains(e.target)&&(scrollAttempted||story.contains(e.target)))startOnScroll(true);
},{passive:true});
window.addEventListener('keydown',e=>{
 if(!soundButton.contains(e.target)&&scrollKeys.includes(e.key))startOnScroll(true);
});
// Every canvas frame is an actual frame of the approved 24fps source video.
// Keep the last successfully decoded frame visible, even during a network request.
const context=film.getContext('2d',{alpha:false});
const FRAMES=265,PER_SHEET=8,SHEETS=Math.ceil(FRAMES/PER_SHEET);
const cache=new Map(),loading=new Map(),errors=new Map();
let targetFrame=0,drawnFrame=-1,direction=1;
const sheetOf=frame=>Math.floor(frame/PER_SHEET);
const sheetUrl=i=>'assets/film-frames/atlas-'+String(i+1).padStart(3,'0')+'.webp';
function trim(){if(cache.size<=5)return;const target=sheetOf(targetFrame);const keys=[...cache.keys()].sort((a,b)=>Math.abs(b-target)-Math.abs(a-target));while(cache.size>5)cache.delete(keys.shift())}
function renderFrame(){
  if(!context)return;
  const i=sheetOf(targetFrame),img=cache.get(i);
  if(!img)return;
  if(drawnFrame===targetFrame){if(!nativeAuto)autoFilm.classList.remove('ready');return;}
  const tile=targetFrame%PER_SHEET;
  try{context.drawImage(img,(tile%4)*480,Math.floor(tile/4)*848,480,848,0,0,480,848);drawnFrame=targetFrame;film.classList.add('ready');film.dataset.frame=String(drawnFrame);status.hidden=true;if(!nativeAuto)autoFilm.classList.remove('ready')}catch{}
}
function requestSheet(i){
  if(i<0||i>=SHEETS||cache.has(i)||loading.has(i)||loading.size>=4)return;
  if(errors.has(i)&&Date.now()-errors.get(i)<2500)return;
  const img=new Image();
  img.onload=()=>{loading.delete(i);cache.set(i,img);renderFrame();trim();prefetch()};
  img.onerror=()=>{loading.delete(i);errors.set(i,Date.now());if(i===sheetOf(targetFrame)){status.hidden=false;status.textContent='جارٍ تحميل المشهد…';setTimeout(()=>{if(!cache.has(i)&&i===sheetOf(targetFrame))requestSheet(i)},2600)}};
  loading.set(i,img);img.src=sheetUrl(i);
}
function prefetch(){
  const i=sheetOf(targetFrame);
  [i,i+direction,i+2*direction,i-direction].forEach(requestSheet);
}
function renderProgress(p){
  root.style.setProperty('--p',p.toFixed(5));root.style.setProperty('--guide',Math.max(0,1-p*7));root.style.setProperty('--intro',Math.max(0,1-p*11).toFixed(4));
  autoButton.hidden=p>=.9995&&!autoPlaying;
}
function render(p){
  renderProgress(p);
  const next=Math.min(FRAMES-1,Math.round(p*(FRAMES-1)));
  if(next!==targetFrame){direction=next>targetFrame?1:-1;targetFrame=next}
  renderFrame();prefetch();
}
function animate(){
  raf=0;const delta=progress-current;
  if(reduced||Math.abs(delta)<.0005)current=progress;else current+=delta*.28;
  render(current);
  if(Math.abs(progress-current)>.0005)raf=requestAnimationFrame(animate);
  else if(current!==progress){current=progress;render(current)}
}
function wake(){if(!raf)raf=requestAnimationFrame(animate)}
function storyMetrics(){
  const start=story.offsetTop;
  const overlap=Math.max(0,start+story.offsetHeight-invitation.offsetTop);
  return {start,distance:Math.max(1,story.offsetHeight-scene.offsetHeight-overlap)};
}
function update(){
  if(autoPlaying)return;
  const {start,distance}=storyMetrics();
  progress=clamp((window.scrollY-start)/distance);wake();
}
window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update,{passive:true});window.addEventListener('pageshow',update);prefetch();update();
// A deliberately paced transition, with manual scroll always able to interrupt it.
let skipRAF=0;
function stopSkip(){if(skipRAF){cancelAnimationFrame(skipRAF);skipRAF=0}}
function skipToInvitation(){
  stopAuto();stopSkip();
  const from=window.scrollY,to=invitation.getBoundingClientRect().top+from;
  if(reduced||Math.abs(to-from)<5){window.scrollTo(0,to);return}
  const duration=850+1550*Math.min(1,Math.abs(to-from)/Math.max(1,invitation.offsetTop));
  const begin=performance.now();
  function move(now){const p=Math.min(1,(now-begin)/duration),ease=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;window.scrollTo(0,from+(to-from)*ease);if(p<1)skipRAF=requestAnimationFrame(move);else{skipRAF=0;window.scrollTo(0,to)}}
  skipRAF=requestAnimationFrame(move);
}
// Native video is loaded only for automatic viewing. Manual scrolling keeps the canvas.
const FILM_DURATION=(FRAMES-1)/24*1000;
let nativeStart=0;
function syncAutoVideo(){
  if(!autoPlaying||!nativeAuto||!autoFilm.duration||autoFilm.seeking)return;
  const p=clamp(autoFilm.currentTime/autoFilm.duration);
  current=progress=p;
  renderProgress(p);
  const {start,distance}=storyMetrics();
  window.scrollTo(0,start+distance*p);
}
function stopAuto(){
  if(!autoPlaying)return;
  if(nativeAuto){syncAutoVideo();autoFilm.pause()}
  cancelAnimationFrame(autoRAF);autoRAF=0;autoPlaying=false;nativeAuto=false;
  story.classList.remove('is-auto-playing');
  autoButton.setAttribute('aria-pressed','false');
  autoButton.querySelector('.auto-label').textContent='عرض تلقائي';
  render(current);update();
}
function setAutoPlaying(){
  stopSkip();startOnScroll(true);
  autoPlaying=true;
  if(raf){cancelAnimationFrame(raf);raf=0}
  story.classList.add('is-auto-playing');
  autoButton.setAttribute('aria-pressed','true');
  autoButton.querySelector('.auto-label').textContent='إيقاف العرض';
}
// Canvas fallback for browsers that cannot play the native video.
function startFrameAuto(){
  const {start,distance}=storyMetrics();
  let elapsed=clamp((window.scrollY-start)/distance)*FILM_DURATION;
  let last=performance.now();
  nativeAuto=false;setAutoPlaying();
  function step(now){
    if(!autoPlaying)return;
    const nextElapsed=Math.min(FILM_DURATION,elapsed+Math.min(330,Math.max(0,now-last)));
    last=now;
    const p=nextElapsed/FILM_DURATION;
    const frame=Math.round(p*(FRAMES-1));
    if(!cache.has(sheetOf(frame))){requestSheet(sheetOf(frame));autoRAF=requestAnimationFrame(step);return}
    elapsed=nextElapsed;current=progress=p;render(p);
    const bounds=storyMetrics();
    window.scrollTo(0,bounds.start+bounds.distance*p);
    if(elapsed>=FILM_DURATION){stopAuto();skipToInvitation();return}
    autoRAF=requestAnimationFrame(step);
  }
  autoRAF=requestAnimationFrame(step);
}
function fallbackAuto(){
  if(!autoPlaying||!nativeAuto)return;
  stopAuto();startFrameAuto();
}
function startAuto(){
  if(autoFilm.error){startFrameAuto();return}
  const {start,distance}=storyMetrics();
  nativeStart=clamp((window.scrollY-start)/distance);
  nativeAuto=true;setAutoPlaying();
  autoFilm.muted=true;
  if(!autoFilm.getAttribute('src'))autoFilm.src='assets/story-auto.mp4';
  try{autoFilm.currentTime=nativeStart*(autoFilm.duration||11.041667)}catch{}
  autoFilm.play().catch(fallbackAuto);
  function sync(){if(!autoPlaying||!nativeAuto)return;syncAutoVideo();autoRAF=requestAnimationFrame(sync)}
  autoRAF=requestAnimationFrame(sync);
}
autoFilm.addEventListener('loadedmetadata',()=>{if(nativeAuto&&autoPlaying&&nativeStart>0)autoFilm.currentTime=nativeStart*autoFilm.duration});
autoFilm.addEventListener('playing',()=>{if(nativeAuto&&autoPlaying)autoFilm.classList.add('ready')});
autoFilm.addEventListener('timeupdate',syncAutoVideo);
autoFilm.addEventListener('error',fallbackAuto);
autoFilm.addEventListener('ended',()=>{if(nativeAuto&&autoPlaying){syncAutoVideo();stopAuto();skipToInvitation()}});
autoButton.addEventListener('click',()=>{if(autoPlaying)stopAuto();else startAuto()});
function stopMotion(){stopAuto();stopSkip()}
window.addEventListener('wheel',stopMotion,{passive:true});
window.addEventListener('touchstart',e=>{if(!autoButton.contains(e.target))stopMotion()},{passive:true});
window.addEventListener('keydown',e=>{if(scrollKeys.includes(e.key)&&!autoButton.contains(e.target))stopMotion()});
$('#skip').addEventListener('click',()=>{startOnScroll(true);skipToInvitation()});
$('#replay').addEventListener('click',()=>{stopMotion();window.scrollTo({top:0,behavior:reduced?'instant':'smooth'});if(soundIntent){music.currentTime=0;playMusic()}});
soundButton.addEventListener('click',()=>{
 autoArmed=false;soundButton.classList.remove('needs-tap');
 if(soundButton.getAttribute('aria-pressed')==='true'){++playRequest;soundIntent=false;music.pause();syncSound()}else playMusic();
});
// Guest-specific event details.
const guests={
 qasim:{role:'معازيم قاسم',message:'نتشرّف باستقبالكم في منزل العريس، ثم ننطلق معاً إلى منزل العروس.',time:'٢:٣٠ مساءً',when:'2027-01-01T14:30:00+03:00',utc:'20270101T113000Z',place:'منزل العريس',label:'موقع منزل العريس عبر Waze',url:'https://waze.com/ul/hsvztcwnk9'},
 tayba:{role:'معازيم طيبة',message:'نتشرّف باستقبالكم مباشرةً في منزل العروس لمشاركتنا فرحة عقد القران.',time:'٣:٠٠ مساءً',when:'2027-01-01T15:00:00+03:00',utc:'20270101T120000Z',place:'منزل العروس',label:'موقع منزل العروس عبر Waze',url:'https://waze.com/ul/hsvztcepvz'}
};
const ar=n=>String(n).padStart(2,'0').replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
let guestKey=null,target=null,selectionTimer=0;
const chooser=$('#guest-chooser'),details=$('#guest-details'),changeGuest=$('#change-guest');
const guestButtons=chooser.querySelectorAll('button');
const guestFromUrl=()=>{const key=new URL(location.href).searchParams.get('guest');return Object.hasOwn(guests,key)?key:null};
const initialGuest=guestFromUrl();
const wasGeneric=!initialGuest;
function tick(){if(target===null)return;let t=Math.max(0,Math.floor((target-Date.now())/1000));$('#days').textContent=ar(Math.floor(t/86400));$('#hours').textContent=ar(Math.floor(t/3600)%24);$('#minutes').textContent=ar(Math.floor(t/60)%60);$('#seconds').textContent=ar(t%60);$('#count-note').textContent=t?'':'حلّ يوم فرحتنا'}
function setGuest(key,updateUrl=false,animateDetails=false){
 const g=guests[key];if(!Object.hasOwn(guests,key)||!g)return;
 guestKey=key;target=new Date(g.when).getTime();
 $('#guest-role').textContent=g.role;$('#guest-message').textContent=g.message;$('#guest-time').textContent=g.time;
 $('#location-link').href=g.url;$('#location-label').textContent=g.label;
 changeGuest.hidden=!wasGeneric;
 chooser.hidden=true;details.hidden=false;
 if(animateDetails&&!reduced){details.classList.remove('guest-reveal');void details.offsetWidth;details.classList.add('guest-reveal')}
 if(updateUrl){const url=new URL(location.href);url.searchParams.set('guest',key);history.replaceState(null,'',url)}
 tick();
}
function showChoice(updateUrl=false){
 clearTimeout(selectionTimer);guestKey=null;target=null;details.hidden=true;chooser.hidden=false;
 guestButtons.forEach(b=>{b.disabled=false;b.classList.remove('bloom-selected','bloom-muted')});
 if(updateUrl){const url=new URL(location.href);url.searchParams.delete('guest');history.replaceState(null,'',url)}
}
guestButtons.forEach(button=>button.addEventListener('click',()=>{
 clearTimeout(selectionTimer);guestButtons.forEach(b=>{b.disabled=true;b.classList.add(b===button?'bloom-selected':'bloom-muted')});
 selectionTimer=setTimeout(()=>setGuest(button.dataset.guest,true,true),reduced?0:480);
}));
changeGuest.addEventListener('click',()=>{showChoice(true);chooser.querySelector('button').focus({preventScroll:true})});
window.addEventListener('popstate',()=>{const key=guestFromUrl();key?setGuest(key):showChoice()});
initialGuest?setGuest(initialGuest):showChoice();setInterval(tick,1000);
// Calendar export and link sharing.
$('#calendar').addEventListener('click',()=>{
 if(!guestKey)return;const g=guests[guestKey];
 const l=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Qasim Tayba//Invitation//AR','BEGIN:VEVENT','UID:qasim-tayba-'+guestKey+'-20270101@invitation','DTSTAMP:20261227T000000Z','DTSTART:'+g.utc,'SUMMARY:عقد قران قاسم وطيبة - '+g.role,'LOCATION:الأعظمية - '+g.place,'DESCRIPTION:'+g.url,'END:VEVENT','END:VCALENDAR'];
 const u=URL.createObjectURL(new Blob([l.join('\r\n')],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='qasim-tayba-'+guestKey+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)
});
$('#share').addEventListener('click',async()=>{try{if(navigator.share)await navigator.share({title:'دعوة عقد قران قاسم وطيبة',text:'نتشرف بحضوركم عقد قراننا',url:location.href});else{await navigator.clipboard.writeText(location.href);$('#share-feedback').textContent='تم نسخ رابط الدعوة'}}catch(e){if(e.name!=='AbortError')$('#share-feedback').textContent='يمكنكم مشاركة رابط الصفحة'}});

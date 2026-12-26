'use strict';
const $=id=>document.getElementById(id);
const {cfg,sizes}=window.teoConfig, canvas=$('canvas'), bar=document.querySelector('progress');
let running=false, scene='', stopped=false, soundOff=false;
const cover=$('cover'), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const logoUntil=performance.now()+(reduced?0:1580);
let ready=false, transition=0;
function reveal(){
 if(stopped||running)return;
 running=true;
 cover.hidden=true;
 clearTimeout(transition);
 canvas.dataset.scene=scene;
 remember();
}
function welcome(){
 ready=true;bar.value=100;$('message').textContent='물안개 나루에 도착했습니다';
 if(reduced)return reveal();
 transition=setTimeout(()=>{
   if(stopped||running)return;
   cover.classList.add('leaving');
   transition=setTimeout(reveal,250);
 },Math.max(0,logoUntil-performance.now()));
}
cover.addEventListener('click',()=>{if(ready&&!stopped)reveal()});
const total=Object.values(sizes).reduce((a,b)=>a+b,0), received={};
const saveKey='teogamz.anotherworld.04.v2',backup=saveKey+'.mirror';
const remember=()=>{if(running&&!$('tips').open)canvas.focus({preventScroll:true})};
function warn(message='저장 차단됨 · 이 탭에서만 진행'){
 $('saving').textContent=message;$('saving').classList.add('warn');
}
function valid(text){
 try{
  const x=JSON.parse(text);
  return x && Array.isArray(x.lv) && x.lv.length===3 && x.lv.every(v=>Number.isInteger(v)&&v>=0&&v<=4) &&
    ['pearls','runs','wins','best'].every(k=>Number.isInteger(x[k])&&x[k]>=0)&&
    typeof x.mute==='boolean' && typeof x.trained==='boolean' && x.checkpoint && typeof x.checkpoint==='object' && !Array.isArray(x.checkpoint);
 }catch{return false}
}
let session='',seen=null,disabled=false;
try{
 seen=localStorage.getItem(saveKey);
 const copy=localStorage.getItem(backup);
 const legacy=(!seen&&!copy)?localStorage.getItem('teogamz.anotherworld.04.v1'):null;
 session=[seen,copy,legacy].find(valid)||'';
 if(!session&&(seen||copy)){disabled=true;warn('저장 확인 필요 · 덮어쓰기 중지')}
 else if(session&&session!==seen){localStorage.setItem(saveKey,session);seen=session}
 const key=saveKey+'.probe';localStorage.setItem(key,'1');localStorage.removeItem(key);
}catch{warn()}
window.teoRead=()=>session;
window.teoSave=payload=>{
 session=payload;
 if(disabled)return;
 try{
  if(localStorage.getItem(saveKey)!==seen){
    disabled=true;warn('다른 탭에서 진행됨 · 여기서는 저장 중지');return;
  }
  localStorage.setItem(saveKey,payload);seen=payload;
  // Mirror the committed state, including a cleared checkpoint on death.
  try{localStorage.setItem(backup,payload)}catch{
   localStorage.removeItem(backup);warn('기본 저장 완료 · 여분 저장 공간 부족');
  }
 }catch{warn()}
};
window.teoAttach=flush=>{
 window.addEventListener('pagehide',flush);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){releaseAll();flush()}});
};
window.teoFetch=async function(file){
 const name=String(file).split('/').pop();
 if(!sizes[name])return fetch(file);
 received[name]=0;
 const res=await fetch(file+'.bin'+(name==='index.pck'?'?v='+sizes[name]:''));
 if(!res.ok)throw Error(name+' '+res.status);
 const cnt=new TransformStream({transform(chunk,c){
  received[name]=(received[name]||0)+chunk.byteLength;
  const percent=Math.min(100,Math.floor(Object.values(received).reduce((a,b)=>a+b,0)*100/total));
  bar.value=percent;
  if(!stopped)$('message').textContent=percent<100?'나루로 출발하는 중  ·  '+percent+'%':'마을에 불을 밝히는 중…';
  c.enqueue(chunk);
 }});
 // Validate the compressed file before exposing it to the engine's stream reader.
 const bytes=await new Response(res.body.pipeThrough(cnt)).blob();
 if(bytes.size!==sizes[name])throw Error(name+' incomplete');
 const stream=bytes.stream().pipeThrough(new DecompressionStream('gzip'));
 return new Response(stream,{headers:{'Content-Type':name.endsWith('wasm')?'application/wasm':'application/octet-stream'}});
};
const confirmKeys='Enter / Space';
const hints={
 home:'방향키  선택   ·   '+confirmKeys+'  확인',
 replace:'↑ ↓  선택    '+confirmKeys+'  확인    Esc  취소    ·    성장을 남기려면 재도전을 선택하세요.',
 tutorial:'방향키  연습 선택   ·   '+confirmKeys+'  확인   ·   Tab  연계기 연습',
 lab:'1 ~ 6  연계기 선택   ·   Tab 또는 Esc  돌아가기',
 overture:'Tab 또는 '+confirmKeys+'  결전으로',
 homecoming:'Tab 또는 '+confirmKeys+'  에필로그로',
 credits:'Tab 또는 '+confirmKeys+'  여행 기록으로',
 intro:confirmKeys+'  대사 읽기   ·   ← 또는 Backspace  이전 대사   ·   Tab  장면 건너뛰기',
 gift:'Tab  정령 체험   ·   1, 2, 3  선택   ·   0  유지',
 pause:confirmKeys+'  선택    Esc  돌아가기',
 route:'3  공구 정비    1  연꽃 샘    2  폭풍의 눈',
 forge:'방향키  비교    '+confirmKeys+'  강화    Esc  돌아가기'
};
function notice(msg,label='다시 시도'){
 clearTimeout(transition);cover.classList.remove('leaving');cover.classList.add('problem');
 stopped=true;running=false;$('cover').hidden=false;$('loading').hidden=true;$('retry').hidden=false;$('retry').textContent=label;$('message').textContent=msg;
}
const baseKeys=['ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyA','KeyS','KeyD','KeyF'];
const remapped=new Map();
let currentKeys=baseKeys;
function syncBindings(json,rotateKeys){
 if(!json)return;
 const labels=JSON.parse(json);
 const special={'↑':'ArrowUp','←':'ArrowLeft','↓':'ArrowDown','→':'ArrowRight',SPACE:'Space',SHIFT:'ShiftLeft',CTRL:'ControlLeft',CONTROL:'ControlLeft'};
 currentKeys=labels.map((k,i)=>special[k]||(/^[A-Z]$/.test(k)?'Key'+k:/^[0-9]$/.test(k)?'Digit'+k:baseKeys[i]));
 const [, , , ,a,s,d,f]=labels;
 const move=currentKeys.slice(0,4).every((k,i)=>k===baseKeys[i])?'방향키':labels.slice(0,4).join(' · ');
 $('moveKeys').textContent=move;
 document.querySelectorAll('[data-slot]').forEach(node=>node.textContent=labels[Number(node.dataset.slot)]);
 document.querySelectorAll('.ab button').forEach((btn,i)=>{
  btn.textContent=labels[4+i];btn.classList.toggle('long',btn.textContent.length>2);
 });
 const slot=currentKeys.indexOf('Space');
 const shoreKeys=slot>=0&&slot<4?'Enter':confirmKeys;
 const fieldKeys=slot>=0?'Enter':confirmKeys;
 $('fieldKeys').textContent=fieldKeys;
 $('shoreKeys').textContent=shoreKeys;
 $('rotateKeys').textContent=rotateKeys;
 hints.shore=move+'  이동    Tab  종이배 조사    '+shoreKeys+'  서린 만나기';
 hints.walk=hints.shore;
 hints.field=a+'  조사    '+s+'  질주    '+d+'  초록빛 탐색    J  수첩    '+fieldKeys+'  목표 따라가기';
 hints.fight=a+'  공구 공격    '+s+'  회피    '+d+'  꼬리 회전    '+f+'  달빛 해방    Esc  정지';
 hints.puzzle='방향키  조각 선택    '+rotateKeys+'  회전    H  조각 하나 자동으로 맞추기';
}
let chainText='';
window.teoChain=(mode,detail)=>{
 canvas.dataset.chain=mode;$('app').dataset.chain=mode;
 chainText=detail;
 if(scene==='fight')$('hint').textContent=detail||hints.fight;
};
window.teoView=(name,lesson,muted,labels,selection,accept,rotateKeys,difficulty)=>{
 if(stopped)return;
 syncBindings(labels,rotateKeys);
 if(name==='journal'){
  const action={equip:'부적으로 선택',replace:'부적 교체',remove:'부적 빼기',locked:'돌아가기 선택'};
  const book=lesson==='story'?accept+'  돌아가기    Tab  수집품 보기':
   lesson==='back'?accept+'  돌아가기    ↑ ↓  수집품으로    Tab  이야기 보기':
   '방향키  선택    '+accept+'  '+action[lesson]+'    Tab  이야기 보기';
  hints.journal=book+'    Esc / J / Backspace  닫기';
 }
 if(name==='puzzle'&&lesson==='1')hints.puzzle='방향키  등불 선택    '+rotateKeys+'  주변 십자 모양 전환    H  한 수 도움';
 if(name==='puzzle'&&lesson==='2')hints.puzzle='방향키  상자 선택    '+rotateKeys+'  반대쪽으로 옮기기    H  한 수 도움';
 document.querySelector('[data-key="KeyH"]').textContent=name==='puzzle'?'맞추기':'도움';
 scene=name;canvas.dataset.lesson=lesson;
 canvas.dataset.difficulty=difficulty;
 hints.weapon='난이도 '+difficulty+'    ·    ← →  난이도 변경    ↑ ↓  무기 선택    '+confirmKeys+'  출발';
 hints.won='↑ ↓  메뉴 선택    '+confirmKeys+'  확인    ·    재도전에서 무기를 바꿀 수 있습니다';
 hints.lost=lesson==='fall'?'도전 종료    ·    잠시 후 이번 도전의 기록을 확인하세요.':hints.won;
 if(scene!=='fight')window.teoChain('','');
 if(!ready)welcome();
 if(running)canvas.dataset.scene=name;
 soundOff=muted;$('mute').textContent=muted?'소리 꺼짐':'소리 켜짐';$('mute').setAttribute('aria-pressed',String(muted));
 $('hint').textContent=hints[name]||(['story','epilogue'].includes(name)?hints.intro:'방향키  선택    '+accept+'  확인    Esc  돌아가기');
 if(name==='fight'&&chainText)$('hint').textContent=chainText;
 if(name==='home'&&selection){
  const [label,id]=JSON.parse(selection);
  canvas.dataset.menu=id;
  $('hint').textContent='↑ ↓  메뉴 이동    ·    '+confirmKeys+'  선택    ·    '+label;
 }else delete canvas.dataset.menu;
};
function key(code,down){
 if(!running)return;
 const input=code,slot=baseKeys.indexOf(input);
 if(down){
  if(slot>=4||slot>=0&&['field','fight','shore','walk'].includes(scene))code=currentKeys[slot];
  remapped.set(input,code);
 }else{
  code=remapped.get(input)||code;remapped.delete(input);
 }
 const key=code.startsWith('Key')?code.slice(3).toLowerCase():code.startsWith('Digit')?code.slice(5):({Space:' ',ShiftLeft:'Shift',ControlLeft:'Control'})[code]||code;
 canvas.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key,code,bubbles:true,cancelable:true}));
}
function tap(code){key(code,true);setTimeout(()=>key(code,false),70)}
$('retry').onclick=()=>location.reload();
$('mute').onclick=()=>{if(ready&&!running)reveal();remember();tap('KeyM')};
window.teoHelp=()=>{if(!$('tips').open)$('tips').showModal();$('tips').scrollTop=0};
$('guide').onclick=()=>{if(scene==='fight')tap('Escape');window.teoHelp()};
$('tips').addEventListener('close',remember);
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await $('app').requestFullscreen()}catch{$('hint').textContent='브라우저 메뉴에서 전체 화면을 선택하세요.'}remember();
};
function touch(enable){$('app').classList.toggle('touch',enable);$('pad').setAttribute('aria-pressed',String(enable));remember()}
$('pad').onclick=()=>{releaseAll();touch(!$('app').classList.contains('touch'))};
touch(matchMedia('(pointer: coarse)').matches);
const pressed=new Map();
let stickId=null, axes=[];
function axis(next){
 for(const code of axes)if(!next.includes(code))key(code,false);
 for(const code of next)if(!axes.includes(code))key(code,true);
 axes=next;
}
function releaseAll(){
 for(const code of pressed.values())key(code,false);
 pressed.clear();stickId=null;axis([]);$('stick').firstElementChild.style.transform='';
}
for(const btn of document.querySelectorAll('[data-key]')){
 btn.addEventListener('pointerdown',e=>{
  e.preventDefault();remember();btn.setPointerCapture(e.pointerId);
  pressed.set(e.pointerId,btn.dataset.key);key(btn.dataset.key,true);
 });
 btn.addEventListener('lostpointercapture',e=>{
  const code=pressed.get(e.pointerId);
  if(code)key(code,false);pressed.delete(e.pointerId);
 });
}
function stick(e){
 if(stickId!==e.pointerId)return;
 const r=$('stick').getBoundingClientRect(),x=(e.clientX-r.left)*2/r.width-1,y=(e.clientY-r.top)*2/r.height-1, l=Math.max(1,Math.hypot(x,y));
 const keys=[];
 if(Math.abs(x/l)>.32)keys.push(x<0?'ArrowLeft':'ArrowRight');
 if(Math.abs(y/l)>.32)keys.push(y<0?'ArrowUp':'ArrowDown');
 axis(keys);
 $('stick').firstElementChild.style.transform='translate('+x/l*66+'%,'+y/l*66+'%)';
}
$('stick').onpointerdown=e=>{e.preventDefault();remember();stickId=e.pointerId;$('stick').setPointerCapture(stickId);stick(e)};
$('stick').onpointermove=stick;
$('stick').onlostpointercapture=e=>{if(e.pointerId===stickId){stickId=null;axis([]);$('stick').firstElementChild.style.transform=''}};
canvas.addEventListener('pointerdown',remember);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('webglcontextlost',()=>notice('그래픽 연결이 끊겼습니다. 다시 열어 이어 하세요.'));
window.addEventListener('blur',releaseAll);
window.addEventListener('orientationchange',releaseAll);
window.addEventListener('keydown',e=>{
 // A click in the page margin puts keyboard focus on the document instead of the game.
 // Keep menu and journal navigation working after a click outside the canvas.
 if(ready&&!stopped&&['home','journal'].includes(scene)&&!$('tips').open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.isComposing){
  const arrow=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code);
  const confirm=['Enter','NumpadEnter','Space'].includes(e.code);
  const nativeTarget=e.target.closest?.('a,button,input,select,textarea,[contenteditable]');
  const closeBook=scene==='journal'&&['Escape','KeyJ','Backspace'].includes(e.code);
  const bookTab=scene==='journal'&&e.code==='Tab'&&!nativeTarget;
  if(arrow||closeBook||bookTab||(confirm&&!nativeTarget&&running)){
   if(!running)reveal();
   if(e.target!==canvas){
    e.stopImmediatePropagation();e.preventDefault();
    remember();
    if(!e.repeat)tap(e.code);
    return;
   }
  }
 }
 if(!running&&!stopped&&!$('tips').open&&e.target===canvas&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.code!=='F11'){
  if(ready&&['Enter','NumpadEnter','Space'].includes(e.code))reveal();
  e.stopImmediatePropagation();e.preventDefault();return;
 }
 if(!running||$('tips').open||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.code==='F11')return;
 if(e.target===canvas&&['Tab','Space','Backspace','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
},true);
async function start(){
 if(location.protocol==='file:')return notice('브라우저에서 웹 주소로 열어 주세요. 압축 파일 안에서는 실행할 수 없습니다.');
 if(!window.Engine)return notice('게임 시작 파일을 받지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.');
 if(!window.WebAssembly||!window.DecompressionStream||!window.TransformStream)return notice('최신 Chrome 또는 Edge에서 열어 주세요.');
 const missing=Engine.getMissingFeatures({threads:false});
 if(missing.length)return notice('실행에 필요한 그래픽 기능을 확인해 주세요. 브라우저의 하드웨어 가속을 켠 후 다시 열어 주세요. '+missing.join(', '));
 const engine=new Engine(cfg);
 await engine.startGame({canvas, onExit:()=>notice('모험을 마쳤습니다. 이 탭을 닫아도 됩니다.','다시 플레이')});
}
start().catch(e=>{console.error(e);notice('게임 파일을 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.')});

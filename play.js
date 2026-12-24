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
const saveKey='teogamz.anotherworld.04.v1';
const remember=()=>{if(running&&!$('tips').open)canvas.focus({preventScroll:true})};
function warn(){ $('saving').textContent='저장 차단됨 · 이 탭에서만 진행'; $('saving').classList.add('warn') }
let session='';
try{const key=saveKey+'.probe';localStorage.setItem(key,'1');localStorage.removeItem(key);session=localStorage.getItem(saveKey)||''}catch{warn()}
window.teoRead=()=>session;
window.teoSave=payload=>{session=payload;try{localStorage.setItem(saveKey,payload)}catch{warn()}};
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
const hints={home:'방향키  선택   ·   Enter  확인   ·   F1  키 설정',intro:'Enter  대사 읽기   ·   Backspace  이전 대사   ·   Tab  장면 건너뛰기',shore:'Tab  종이배 조사   ·   Enter  서린 만나기',field:'A  조사    S  질주    D  탐색    J  수첩    Enter  목표 따라가기',fight:'A  망치    S  회피    D  꼬리 회전    F  달빛 해방    Esc  정지',gift:'Tab  정령 체험   ·   1, 2, 3  선택   ·   0  유지',puzzle:'방향키  이동    A  회전    H  힌트',pause:'Enter  선택    Esc  돌아가기',journal:'방향키  물건 선택    Tab  이야기 보기    J  닫기'};
function notice(msg,label='다시 시도'){
 clearTimeout(transition);cover.classList.remove('leaving');cover.classList.add('problem');
 stopped=true;running=false;$('cover').hidden=false;$('loading').hidden=true;$('retry').hidden=false;$('retry').textContent=label;$('message').textContent=msg;
}
const baseKeys=['ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyA','KeyS','KeyD','KeyF'];
const remapped=new Map();
let currentKeys=baseKeys;
function syncBindings(json){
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
 hints.intro='Enter  대사 읽기   ·   ← 또는 Backspace  이전 대사   ·   Tab  장면 건너뛰기';
 hints.shore=move+'  이동    Tab  종이배 조사    Enter  서린 만나기';
 hints.field=a+'  조사    '+s+'  질주    '+d+'  초록빛 탐색    J  수첩    Enter  목표 따라가기';
 hints.fight=a+'  망치    '+s+'  회피    '+d+'  꼬리 회전    '+f+'  달빛 해방    Esc  정지';
 hints.puzzle='방향키  이동    '+a+'  회전    H  힌트';
}
window.teoView=(name,lesson,muted,labels,selection)=>{
 if(stopped)return;
 syncBindings(labels);
 scene=name;canvas.dataset.lesson=lesson;
 if(!ready)welcome();
 if(running)canvas.dataset.scene=name;
 soundOff=muted;$('mute').textContent=muted?'소리 꺼짐':'소리 켜짐';$('mute').setAttribute('aria-pressed',String(muted));
 $('hint').textContent=hints[name]||(['story','epilogue'].includes(name)?hints.intro:'방향키  선택    Enter  확인    Esc  돌아가기');
 if(name==='home'&&selection){
  const [label,id]=JSON.parse(selection);
  canvas.dataset.menu=id;
  $('hint').textContent='↑ ↓  메뉴 이동    ·    Enter  선택    ·    '+label;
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
$('guide').onclick=()=>{if(scene==='fight')tap('Escape');$('tips').showModal()};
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
window.addEventListener('keydown',e=>{
 // A click in the page margin puts keyboard focus on the document instead of the game.
 // Route only main-menu navigation. Keep native controls and the help dialog operable.
 if(ready&&!stopped&&scene==='home'&&!$('tips').open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.isComposing){
  const arrow=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code);
  const confirm=['Enter','NumpadEnter','Space'].includes(e.code);
  const nativeTarget=e.target.closest?.('a,button,input,select,textarea,[contenteditable]');
  if(arrow||(confirm&&!nativeTarget&&running)){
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
 if(e.target===canvas&&['Tab','Space','Backspace','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','F1'].includes(e.code))e.preventDefault();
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

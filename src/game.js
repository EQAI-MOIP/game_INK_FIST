'use strict';
// INK FIST: original, dependency-free WebGL game. Coordinates: X scroll, Y height, Z depth.
(() => {
const $=id=>document.getElementById(id), F=$('fx'), ctx=F.getContext('2d');
let C=$('game'),gl=null,fallback=null,rendererReason='';
function rendererStatus(reason=''){
 const name=gl?'WebGL':'Canvas 3D';
 document.documentElement.dataset.inkRenderer=name;
 document.querySelector('footer span').textContent='직접 제작한 3D 관절 모델 · '+name+' · 외부 리소스 없음';
 $('rendererStatus').textContent='렌더러: '+name+(reason?' (자동 전환)':'');
 $('rendererStatus').title=reason;
}
function switchToCanvas(reason){
 // A canvas cannot switch context types after WebGL was acquired. Use a fresh surface.
 const fresh=C.cloneNode(false);C.replaceWith(fresh);C=fresh;gl=null;
 fallback=C.getContext('2d');if(!fallback)throw new Error('Canvas 2D 렌더러도 사용할 수 없습니다.');
 rendererReason=String(reason||'');rendererStatus(rendererReason);
}
if(!ctx){window.__inkBootFail('화면 효과용 Canvas를 사용할 수 없습니다.');return;}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t, smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}, rand=(a,b)=>a+Math.random()*(b-a), sign=x=>x<0?-1:1;
const V=(x=0,y=0,z=0)=>[x,y,z], add=(a,b)=>a.map((n,i)=>n+b[i]), sub=(a,b)=>a.map((n,i)=>n-b[i]), mul=(a,s)=>a.map(n=>n*s), dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], len=a=>Math.hypot(...a), norm=a=>mul(a,1/(len(a)||1)), lerpV=(a,b,t)=>a.map((n,i)=>mix(n,b[i],t));
const INK=.065, MID=.30, PAPER=.985;
// Flat monochrome materials, with a view-dependent rim on white spherical heads.
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
let program,buffer,uCam,uAngle;
try{
 if(new URLSearchParams(location.search).get('renderer')!=='canvas')gl=C.getContext('webgl',{antialias:true,alpha:false,depth:true,failIfMajorPerformanceCaveat:true});
 if(gl){const vs=shader(gl.VERTEX_SHADER,`attribute vec3 aPos; attribute vec3 aNormal; attribute vec2 aStyle; uniform vec4 uCamera; uniform vec2 uAngle; varying vec3 vNormal; varying vec2 vStyle; void main(){vec3 p=aPos-vec3(uCamera.x,uCamera.y,0.0);gl_Position=vec4(p.x/uCamera.z,(p.y*uAngle.x-p.z*uAngle.y)/uCamera.w,(-p.y*uAngle.y-p.z*uAngle.x)/40.0,1.0);vNormal=aNormal;vStyle=aStyle;}`);
const fs=shader(gl.FRAGMENT_SHADER,`precision mediump float; varying vec3 vNormal; varying vec2 vStyle; uniform vec2 uAngle;void main(){vec3 n=normalize(vNormal);float facing=dot(n,vec3(0.0,uAngle.y,uAngle.x));float shade=vStyle.x;if(vStyle.y>0.5){shade=mix(0.065,shade,smoothstep(0.39,0.47,facing));}else if(vStyle.y< -0.5){shade=shade*(0.93+0.07*max(0.0,dot(n,normalize(vec3(-0.4,0.9,0.5)))));}gl_FragColor=vec4(vec3(shade),1.0);}`);
program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);for(const [name,n,offset] of [['aPos',3,0],['aNormal',3,12],['aStyle',2,24]]){let loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,32,offset);}uCam=gl.getUniformLocation(program,'uCamera');uAngle=gl.getUniformLocation(program,'uAngle');gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(.985,.985,.969,1);}
 if(gl)rendererStatus();else switchToCanvas('WebGL 미지원, 비활성화 또는 Canvas 모드 선택');
}catch(e){try{switchToCanvas(e.message||e);}catch(f){window.__inkBootFail(f);return;}}
let vertices=new Float32Array(800000),vi=0,drawList=[],primitiveCount=0;
function vert(p,n,col,mode=0){if(vi+8>vertices.length){const a=new Float32Array(vertices.length*2);a.set(vertices);vertices=a;}vertices[vi++]=p[0];vertices[vi++]=p[1];vertices[vi++]=p[2];vertices[vi++]=n[0];vertices[vi++]=n[1];vertices[vi++]=n[2];vertices[vi++]=col;vertices[vi++]=mode;}
function tri(a,b,c,n,col,mode=0){vert(a,n,col,mode);vert(b,n,col,mode);vert(c,n,col,mode);}
function quad(a,b,c,d,n,col,mode=0){tri(a,b,c,n,col,mode);tri(a,c,d,n,col,mode);}
function makeSphere(nx,ny){const out=[];const pt=(i,j)=>{let a=i/nx*Math.PI*2,b=j/ny*Math.PI;return V(Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a));};for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);out.push(a,b,c,a,c,d);}return out;}const ballMesh=makeSphere(24,14),jointMesh=makeSphere(8,5);
function sphere(p,r,col,mode=0,small=false,scale=V(1,1,1)){if(fallback){drawList.push({type:'sphere',p,r,col,mode,scale,depth:p[2]+p[1]*.172});return;}for(const n of small?jointMesh:ballMesh)vert(V(p[0]+r*n[0]*scale[0],p[1]+r*n[1]*scale[1],p[2]+r*n[2]*scale[2]),n,col,mode);}
function tube(a,b,r,col=INK,steps=8){if(fallback){drawList.push({type:'tube',a,b,r,col,depth:(a[2]+b[2]+(a[1]+b[1])*.172)/2});return;}let axis=sub(b,a),length=len(axis);if(length<.001)return;axis=mul(axis,1/length);let u=norm(cross(axis,Math.abs(axis[1])>.92?V(1,0,0):V(0,1,0))),v=cross(axis,u);for(let i=0;i<steps;i++){let q=i/steps*Math.PI*2,w=(i+1)/steps*Math.PI*2,n=add(mul(u,Math.cos(q)),mul(v,Math.sin(q))),m=add(mul(u,Math.cos(w)),mul(v,Math.sin(w)));let a1=add(a,mul(n,r)),a2=add(a,mul(m,r)),b1=add(b,mul(n,r)),b2=add(b,mul(m,r));vert(a1,n,col,-1);vert(a2,m,col,-1);vert(b2,m,col,-1);vert(a1,n,col,-1);vert(b2,m,col,-1);vert(b1,n,col,-1);tri(a,a2,a1,mul(axis,-1),col);tri(b,b1,b2,axis,col);}}
function box(x,y,z,w,h,d,col,edge=false){if(fallback){drawList.push({type:'box',x,y,z,w,h,d,col,edge,depth:z+y*.172});return;}let a=V(x-w/2,y-h/2,z-d/2),b=V(x+w/2,y-h/2,z-d/2),c=V(x+w/2,y+h/2,z-d/2),e=V(x-w/2,y+h/2,z-d/2),f=add(a,V(0,0,d)),g=add(b,V(0,0,d)),i=add(c,V(0,0,d)),j=add(e,V(0,0,d));quad(a,b,c,e,V(0,0,-1),col);quad(f,j,i,g,V(0,0,1),col);quad(a,e,j,f,V(-1,0,0),col);quad(b,g,i,c,V(1,0,0),col);quad(e,c,i,j,V(0,1,0),col);quad(a,f,g,b,V(0,-1,0),col);if(edge){for(let [p,q] of [[f,g],[g,i],[i,j],[j,f],[e,j],[c,i],[e,c]])tube(p,q,.012,.36,4);}}
function disc(x,y,z,rx,rz,col){if(fallback){drawList.push({type:'disc',x,y,z,rx,rz,col,depth:-100});return;}for(let i=0;i<24;i++){let a=i/24*Math.PI*2,b=(i+1)/24*Math.PI*2;tri(V(x,y,z),V(x+rx*Math.cos(a),y,z+rz*Math.sin(a)),V(x+rx*Math.cos(b),y,z+rz*Math.sin(b)),V(0,1,0),col);}}
const STAGES=[
 {name:'수련의 도장',en:'THE DOJO',boss:'장봉의 문지기',kind:'staff',length:39,hp:102,waves:[['grunt','grunt'],['grunt','kicker','grunt'],['staff','grunt','kicker'],['grunt','staff','grunt']]},
 {name:'대숲의 길',en:'BAMBOO PASS',boss:'질풍의 발차기',kind:'kicker',length:42,hp:118,waves:[['kicker','grunt','grunt'],['staff','kicker','grunt'],['kicker','kicker','grunt'],['staff','kicker','grunt','grunt']]},
 {name:'돌담 골목',en:'STONE ALLEY',boss:'철권의 거인',kind:'brute',length:44,hp:150,waves:[['grunt','brute','grunt'],['staff','kicker','grunt'],['brute','grunt','staff'],['brute','kicker','grunt','grunt']]},
 {name:'달빛 지붕',en:'MOON ROOFTOP',boss:'검무의 그림자',kind:'blade',length:46,hp:140,waves:[['blade','grunt','kicker'],['staff','blade','grunt'],['kicker','brute','blade'],['blade','blade','grunt','kicker']]},
 {name:'먹선의 전당',en:'THE INK HALL',boss:'무영의 사범',kind:'master',length:49,hp:170,waves:[['staff','blade','kicker'],['brute','kicker','staff'],['blade','grunt','brute','kicker'],['brute','blade','staff','kicker']]},
 {name:'안개 나루',en:'MISTY PIER',boss:'회오리의 추격자',kind:'runner',length:51,hp:180,waves:[['runner','grunt','staff'],['sentinel','runner','kicker'],['staff','runner','blade','grunt'],['runner','sentinel','staff','runner']]},
 {name:'등불 시장',en:'LANTERN MARKET',boss:'철벽의 수문장',kind:'sentinel',length:53,hp:208,waves:[['sentinel','runner','grunt'],['blade','sentinel','staff'],['brute','runner','sentinel','grunt'],['sentinel','blade','kicker','runner']]},
 {name:'백설 고개',en:'SNOW PASS',boss:'설산의 장봉왕',kind:'staff',length:55,hp:230,waves:[['staff','runner','sentinel'],['staff','brute','runner'],['sentinel','staff','blade','kicker'],['staff','staff','runner','brute']]},
 {name:'폐허의 성문',en:'RUINED GATE',boss:'파쇄의 거인',kind:'brute',length:57,hp:265,waves:[['brute','sentinel','runner'],['blade','brute','staff'],['runner','brute','sentinel','blade'],['brute','sentinel','brute','kicker']]},
 {name:'무극의 정상',en:'THE LAST SUMMIT',boss:'무극의 달인',kind:'master',length:60,hp:300,waves:[['runner','sentinel','blade','staff'],['brute','runner','kicker','sentinel'],['blade','staff','sentinel','runner'],['brute','blade','staff','runner']]}
];
const MOVES={punch:{duration:.36,wind:.105,end:.205,range:1.48,damage:13,stun:.20,push:.43},hook:{duration:.43,wind:.135,end:.245,range:1.57,damage:17,stun:.24,push:.57},upper:{duration:.53,wind:.17,end:.32,range:1.56,damage:23,stun:.37,push:.92},kick:{duration:.59,wind:.19,end:.35,range:2.03,damage:25,stun:.32,push:.82},palm:{duration:.73,wind:.28,end:.46,range:1.78,damage:31,stun:.43,push:1.05},staff:{duration:.60,wind:.18,end:.38,range:2.65,damage:29,stun:.36,push:.92},blade:{duration:.55,wind:.16,end:.35,range:2.42,damage:33,stun:.38,push:.96},smash:{duration:.90,wind:.43,end:.62,range:2.15,damage:24,stun:.45,push:1.1},burst:{duration:.75,wind:.20,end:.37,range:2.65,damage:44,stun:.55,push:1.25}};
const KIND={grunt:{hp:35,speed:1.8,scale:.92,move:'punch',damage:8},kicker:{hp:45,speed:2.15,scale:.97,move:'kick',damage:10},staff:{hp:50,speed:1.65,scale:1.02,move:'staff',damage:11},brute:{hp:74,speed:1.26,scale:1.22,move:'smash',damage:16},blade:{hp:56,speed:2.0,scale:1.0,move:'blade',damage:12},master:{hp:100,speed:2.3,scale:1.14,move:'palm',damage:14},runner:{hp:43,speed:2.85,scale:.88,move:'hook',damage:11},sentinel:{hp:65,speed:1.55,scale:1.08,move:'palm',damage:13}};
const keys=new Set(), pressed=new Set();let muted=false,audio=null;
function sfx(type){if(muted)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.connect(g);g.connect(audio.destination);let [f1,f2,d,vol,shape]=({hit:[145,46,.10,.09,'triangle'],swing:[340,140,.08,.035,'triangle'],jump:[170,490,.13,.05,'sine'],block:[350,95,.09,.05,'square'],pickup:[420,850,.17,.045,'sine'],win:[330,660,.37,.05,'triangle'],hurt:[110,42,.19,.08,'sawtooth']})[type]||[220,100,.1,.03,'sine'];o.type=shape;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.start(t);o.stop(t+d);}catch{}}
let state='menu', stage=0, P, enemies=[], drops=[], particles=[], floaters=[], score=0,best=0,combo=0,comboTime=0,wave=0,gate=null,bossMade=false,cam=0,shake=0,hitstop=0,clock=0,toastTime=0,cleared=0,kills=0,enemyId=0,pausedFrom='play';
try{best=Math.max(0,Number(localStorage.getItem('ink-fist-best-v1'))||0);}catch{}
const SAVE_KEY='ink-fist-checkpoint-v12', UPGRADE_CAP=5;
const UPGRADES=[{key:'vital',name:'체력 단련',desc:'최대 체력 +15'},{key:'power',name:'강권 수련',desc:'공격력 +10%'},{key:'skill',name:'기력 수련',desc:'기력 획득 +25% · 새 무기 내구도 +2'}];
let upgrades={vital:0,power:0,skill:0},selectedUpgrade='vital',focus=0,checkpoint=null,saveAvailable=true;
function cleanUpgrades(u){return Object.fromEntries(UPGRADES.map(v=>[v.key,clamp(Math.floor(Number(u?.[v.key])||0),0,UPGRADE_CAP)]));}
function validSave(c){return c&&c.version===1&&Number.isInteger(c.stage)&&c.stage>=0&&c.stage<STAGES.length&&['score','kills','hp','uses','focus'].every(k=>Number.isFinite(c[k])&&c[k]>=0)&&c.hp>0&&[null,'staff','blade'].includes(c.weapon)&&c.upgrades&&typeof c.upgrades==='object';}
try{let c=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');if(validSave(c))checkpoint=c;}catch{saveAvailable=false;}
function saveCheckpoint(){checkpoint={version:1,stage,score,kills,hp:P.hp,weapon:P.weapon,uses:P.uses,focus,upgrades:{...upgrades}};try{localStorage.setItem(SAVE_KEY,JSON.stringify(checkpoint));saveAvailable=true;}catch{saveAvailable=false;} }
function forgetCheckpoint(){checkpoint=null;try{localStorage.removeItem(SAVE_KEY);}catch{saveAvailable=false;}}
function addFocus(n){focus=clamp(focus+n*(1+upgrades.skill*.25),0,100);}
function menuExtras(){let b=$('continueRun');b.hidden=!(checkpoint&&(state==='menu'||state==='over'));if(!b.hidden){b.textContent='STAGE '+String(checkpoint.stage+1).padStart(2,'0')+' 이어하기';if(state==='menu')$('primary').innerHTML='새 게임 <span>→</span>';}let note=$('saveStatus');note.hidden=!(checkpoint&&['menu','over','pause'].includes(state));if(!note.hidden)note.textContent=saveAvailable?'관문 시작 지점 저장 · 새 게임은 기존 기록을 덮어씁니다.':'저장소 접근 제한 · 현재 탭에서만 이어하기 가능';$('returnMenu').hidden=state!=='pause';$('upgradeChoices').hidden=state!=='clear';}
function showUpgrades(){const wrap=$('upgradeChoices');if(upgrades[selectedUpgrade]>=UPGRADE_CAP)selectedUpgrade=UPGRADES.find(u=>upgrades[u.key]<UPGRADE_CAP)?.key||'vital';for(const b of wrap.querySelectorAll('button')){const u=UPGRADES.find(u=>u.key===b.dataset.upgrade);b.disabled=upgrades[u.key]>=UPGRADE_CAP;b.setAttribute('aria-pressed',String(u.key===selectedUpgrade));b.querySelector('small').textContent=u.desc+' · Lv.'+upgrades[u.key]+'/'+UPGRADE_CAP;}wrap.hidden=false;}
function restoreRun(){if(!checkpoint||!['menu','over'].includes(state))return;let c=checkpoint;upgrades=cleanUpgrades(c.upgrades);score=Math.floor(c.score);kills=Math.floor(c.kills);focus=clamp(c.focus,0,100);stageInit(c.stage);P.hp=clamp(c.hp,1,P.max);P.uses=c.weapon?clamp(Math.floor(c.uses),0,22):0;P.weapon=P.uses?c.weapon:null;state='play';hidePanel();clearInput();updateHud();toast('STAGE '+String(stage+1).padStart(2,'0')+' · 이어하기',2);}
function toMenu(){if(state!=='pause')return;clearInput();state='menu';score=0;kills=0;focus=0;upgrades={vital:0,power:0,skill:0};stageInit(0);panel('THE TEN INK TRIALS','먹선의 무인','열 개의 관문을 돌파하고 무극의 달인에 도전하세요.','새 게임','ENTER 새 게임 · 저장한 관문은 이어하기');updateHud();}
function fighter(kind,x,z,boss=false){let k=KIND[kind]||KIND.grunt;return {id:++enemyId,kind,x,z,y:0,vy:0,hp:k.hp,max:k.hp,scale:k.scale,face:-1,speed:k.speed,move:k.move,damage:k.damage,attack:null,cool:rand(.35,.85),stun:0,inv:0,dodge:0,guard:false,walk:0,phase:rand(0,6),dead:0,knock:0,weapon:(kind==='staff'||kind==='blade')?kind:null,boss,bossStep:0,enraged:false,hitFlash:0,pose:null};}
function newPlayer(){return {...fighter('hero',1.1,0),id:0,hp:100+upgrades.vital*15,max:100+upgrades.vital*15,scale:1,face:1,speed:4.5,weapon:null,uses:0,chain:0,chainTime:0,cool:0};}
function stageInit(n,carry=false){stage=n;let old=P;P=newPlayer();if(carry&&old){P.hp=Math.min(P.max,Math.max(P.max*.60,old.hp+28+(P.max-old.max)));P.weapon=old.weapon;P.uses=old.uses;}enemies=[];drops=[{x:3.7,z:-.70,type:n===3||n===6||n===9?'blade':'staff'},{x:STAGES[n].length*.53,z:1.0,type:n>=3?'blade':'staff'}];particles=[];floaters=[];wave=0;gate=null;bossMade=false;cam=P.x+1.5;hitstop=0;shake=0;combo=0;comboTime=0;cleared=0;toastTime=0;updateHud();}
function start(){score=0;kills=0;upgrades={vital:0,power:0,skill:0};selectedUpgrade='vital';focus=0;state='play';stageInit(0);saveCheckpoint();hidePanel();toast('STAGE 01 · '+STAGES[0].name,2);}
function toast(s,t=1.6){$('toast').textContent=s;$('toast').classList.add('show');toastTime=t;}
function saveBest(){if(score>best){best=score;try{localStorage.setItem('ink-fist-best-v1',String(best));}catch{}}}
function panel(kicker,title,desc,button,hint){$('panelKicker').textContent=kicker;$('panelTitle').textContent=title;$('panelDesc').textContent=desc;$('primary').innerHTML=button+' <span>→</span>';$('panelHint').textContent=hint;$('overlay').hidden=false;menuExtras();}
function hidePanel(){$('overlay').hidden=true;}
function action(){if(document.documentElement.dataset.inkStatus!=='ready')return;if(state==='menu'||state==='over'||state==='win')start();else if(state==='clear'){if(upgrades[selectedUpgrade]<UPGRADE_CAP)upgrades[selectedUpgrade]++;stageInit(stage+1,true);focus=Math.max(35,focus);state='play';saveCheckpoint();hidePanel();updateHud();toast('STAGE '+String(stage+1).padStart(2,'0')+' · '+STAGES[stage].name,2);}else if(state==='pause'){state=pausedFrom;hidePanel();}clearInput();sfx('pickup');}
function pause(){if(state==='play'){pausedFrom=state;state='pause';panel('BREAK','잠시 정지','호흡을 고르고 다시 전투를 이어가세요.','계속하기','P 또는 ENTER로 재개');}else if(state==='pause'){state=pausedFrom;hidePanel();}clearInput();}
const keymap={KeyA:'ArrowLeft',KeyD:'ArrowRight',KeyW:'ArrowUp',KeyS:'ArrowDown',ShiftRight:'ShiftLeft'};
const allowed=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyJ','KeyK','KeyL','KeyQ','KeyE','KeyR','ShiftLeft','KeyP','Escape','Enter','KeyF']);
const keyboardCodes = new Set();
const controlButtons = [...$('controls').querySelectorAll('[data-key]')];
const buttonPointers = new Map();
const joystick = $('joystick');
const stick = {pointer: null, originX: 0, originY: 0, x: 0, y: 0};
const stickDeadZone = 9;
const stickTravel = 23;
const diagonalThreshold = Math.tan(Math.PI / 8);

function isHeld(key) {
  if (keys.has(key)) return true;
  for (const button of buttonPointers.values()) {
    if (button.dataset.key === key) return true;
  }
  return false;
}

function showHeld(key) {
  const held = isHeld(key);
  for (const button of controlButtons) {
    if (button.dataset.key === key) button.classList.toggle('held', held);
  }
}

function releaseCapture(element, pointer) {
  if (element.hasPointerCapture(pointer)) element.releasePointerCapture(pointer);
}

function resetStick() {
  if (stick.pointer === null) return;
  const pointer = stick.pointer;
  stick.pointer = null;
  stick.x = stick.y = 0;
  joystick.classList.remove('active');
  for (const name of ['left', 'top', 'x', 'y']) joystick.style.removeProperty('--stick-' + name);
  releaseCapture(joystick, pointer);
}

function clearInput() {
  keys.clear();
  keyboardCodes.clear();
  pressed.clear();
  resetStick();
  const activePointers = [...buttonPointers];
  buttonPointers.clear();
  for (const [pointer, button] of activePointers) releaseCapture(button, pointer);
  for (const button of controlButtons) button.classList.remove('held');
}

addEventListener('keydown', event => {
  const key = keymap[event.code] || event.code;
  if (!allowed.has(key)) return;
  event.preventDefault();
  if (event.repeat) return;
  if (key === 'Enter') {
    if (state !== 'play') action();
    return;
  }
  if (key === 'KeyP' || key === 'Escape') { pause(); return; }
  if (key === 'KeyF') { fullscreen(); return; }
  keyboardCodes.add(event.code);
  keys.add(key);
  pressed.add(key);
  showHeld(key);
});

addEventListener('keyup', event => {
  const key = keymap[event.code] || event.code;
  if (!keyboardCodes.delete(event.code)) return;
  if (![...keyboardCodes].some(code => (keymap[code] || code) === key)) keys.delete(key);
  showHeld(key);
});

addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'play') pause();
});
window.screen.orientation?.addEventListener('change', clearInput);

joystick.addEventListener('pointerdown', event => {
  if (state !== 'play' || stick.pointer !== null || event.button !== 0) return;
  event.preventDefault();
  joystick.setPointerCapture(event.pointerId);
  stick.pointer = event.pointerId;
  stick.originX = event.clientX;
  stick.originY = event.clientY;
  const bounds = joystick.getBoundingClientRect();
  // Keep the ring inside the pad while measuring movement from the actual touch point.
  joystick.style.setProperty('--stick-left', clamp(event.clientX - bounds.left, 35, bounds.width - 35) + 'px');
  joystick.style.setProperty('--stick-top', clamp(event.clientY - bounds.top, 35, bounds.height - 51) + 'px');
  joystick.classList.add('active');
});

joystick.addEventListener('pointermove', event => {
  if (event.pointerId !== stick.pointer) return;
  const dx = event.clientX - stick.originX;
  const dy = event.clientY - stick.originY;
  const distance = Math.hypot(dx, dy);
  const scale = Math.min(1, stickTravel / (distance || 1));
  joystick.style.setProperty('--stick-x', dx * scale + 'px');
  joystick.style.setProperty('--stick-y', dy * scale + 'px');
  stick.x = distance >= stickDeadZone && Math.abs(dx) >= Math.abs(dy) * diagonalThreshold ? Math.sign(dx) : 0;
  stick.y = distance >= stickDeadZone && Math.abs(dy) >= Math.abs(dx) * diagonalThreshold ? Math.sign(dy) : 0;
});

const pointerEndEvents = ['pointerup', 'pointercancel', 'lostpointercapture'];
for (const type of pointerEndEvents) {
  joystick.addEventListener(type, event => {
    if (event.pointerId === stick.pointer) resetStick();
  });
}

for (const button of controlButtons) {
  const key = button.dataset.key;
  button.addEventListener('pointerdown', event => {
    if (state !== 'play' || event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    buttonPointers.set(event.pointerId, button);
    pressed.add(key);
    showHeld(key);
  });
  for (const type of pointerEndEvents) {
    button.addEventListener(type, event => {
      if (buttonPointers.get(event.pointerId) !== button) return;
      buttonPointers.delete(event.pointerId);
      showHeld(key);
    });
  }
}
$('primary').addEventListener('click',()=>{try{action();}catch(err){window.__inkBootFail(err);}});
$('continueRun').addEventListener('click',()=>{try{restoreRun();}catch(err){window.__inkBootFail(err);}});$('returnMenu').addEventListener('click',toMenu);
for(const b of $('upgradeChoices').querySelectorAll('button'))b.addEventListener('click',()=>{if(state==='clear'&&!b.disabled){selectedUpgrade=b.dataset.upgrade;showUpgrades();}});
$('pause').addEventListener('click',pause);$('sound').addEventListener('click',()=>{muted=!muted;$('sound').innerHTML='♪ <span>'+(muted?'OFF':'ON')+'</span>';$('sound').setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');if(!muted)sfx('pickup');});function fullscreen(){if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});else document.documentElement.requestFullscreen?.().catch(()=>{});}$('full').addEventListener('click',fullscreen);
function spawnWave(i){let st=STAGES[stage],types=st.waves[i],anchor=[6,15,24,st.length-8][i];gate=Math.min(st.length-2,anchor+4.1);for(let j=0;j<types.length;j++){let behind=j===2&&i>0;let x=behind?Math.max(0,P.x-3.2):Math.min(gate-.45,anchor+1.9+j*.95);enemies.push(fighter(types[j],x,[-.72,.45,1.0,-1.2][j]));}wave++;toast('교전 '+wave+' / 4',1.1);}
function spawnBoss(){let st=STAGES[stage];let b=fighter(st.kind,st.length-2.1,0,true);b.hp=b.max=st.hp;b.scale=Math.max(b.scale,1.22);b.speed*=1.07;b.damage+=3;b.cool=1.2;enemies.push(b);bossMade=true;gate=st.length-0.5;toast('BOSS · '+st.boss,2.2);}
function attack(a,move){if(a.attack||a.stun>0||a.dodge>0||a.dead)return false;let m=MOVES[move];if(!m)return false;a.attack={name:move,t:0,hit:new Set(),spent:false};a.guard=false;if(a===P)sfx('swing');return true;}
function popup(x,y,z,text,life=.65){floaters.push({x,y,z,text,life,max:life});}
function burst(x,y,z,dir,big=false){for(let i=0;i<(big?14:8);i++)particles.push({x,y,z,vx:dir*rand(.6,3.7)+rand(-1,1),vy:rand(-1.2,3.4),vz:rand(-1.5,1.5),life:rand(.16,.40),size:rand(.035,.12),type:'ink'});}
function takeHit(a,by,m,damage){if(a.dead||a.inv>0||a.dodge>0)return false;const guard=a.guard&&a.face===sign(by.x-a.x)&&m!==MOVES.burst;if(guard){damage=Math.max(1,Math.floor(damage*.17));a.inv=.13;a.knock=sign(a.x-by.x)*.3;popup(a.x,a.y+2.55*a.scale,a.z,'GUARD');sfx('block');}else{a.stun=Math.max(a.stun,m.stun*(a.boss?.56:1));a.attack=null;a.knock=sign(a.x-by.x)*m.push*(a.boss?.55:1)*5;a.inv=a===P?.34:.12;a.hitFlash=.12;burst(a.x,a.y+1.35*a.scale,a.z,sign(a.x-by.x),damage>=25);popup(a.x,a.y+2.55*a.scale,a.z,String(damage));shake=Math.max(shake,damage>=25?.14:.07);hitstop=Math.max(hitstop,damage>=25?.047:.025);sfx(a===P?'hurt':'hit');}
a.hp=Math.max(0,a.hp-damage);if(a===P){addFocus(guard?12:5);if(!P.uses)P.weapon=null;combo=0;comboTime=0;if(!a.hp){state='over';saveBest();panel('GAME OVER','패배','도전 점수 '+score.toLocaleString()+' · 격파 '+kills+'명','처음부터','ENTER 새 게임 · 저장한 관문은 이어하기');clearInput();}}else if(by===P){if(m!==MOVES.burst)addFocus(7);combo++;comboTime=1.35;score+=Math.floor(damage*10*(1+Math.min(combo,12)*.035));if(!a.hp){a.dead=0.001;a.attack=null;kills++;score+=a.boss?1500:180;if(a.weapon&&!a.boss)drops.push({x:a.x,z:a.z,type:a.weapon});if(kills%5===0&&!a.boss)drops.push({x:a.x,z:a.z,type:'heal'});popup(a.x,a.y+2.8*a.scale,a.z,a.boss?'BOSS DOWN':'K.O.',1.1);}}return true;}
function canHit(a,b,m){if(m===MOVES.burst)return Math.hypot(b.x-a.x,(b.z-a.z)*1.35)<=m.range&&Math.abs(b.y-a.y)<1.15;const dx=(b.x-a.x)*a.face,dz=Math.abs(b.z-a.z),dy=b.y-a.y;return dx>=-.25&&dx<=m.range*a.scale+.17*b.scale&&dz<.73+(m===MOVES.smash?.22:0)&&dy<.74*a.scale&&dy>-(a===P?1.3:.75);}
function tickAttack(a,dt){if(!a.attack)return;let at=a.attack,m=MOVES[at.name],prev=at.t;at.t+=dt;if(at.t>=m.wind+.035&&prev<=m.end){if(!at.spent){at.spent=true;if(a===P&&['staff','blade'].includes(at.name)){P.uses=Math.max(0,P.uses-1);if(!P.uses)toast('무기 내구도 소진',1.2);}if(at.name==='burst')particles.push({type:'ring',x:a.x,y:a.y+.1,z:a.z,life:.34,max:.34,range:m.range});else if(a===P||a.boss)particles.push({type:'slash',x:a.x,y:a.y+(at.name==='kick'?1.3:1.55)*a.scale,z:a.z+.18,dir:a.face,life:.19,max:.19,range:m.range});}for(let b of (a===P?enemies:[P])){if(!at.hit.has(b.id)&&canHit(a,b,m)&&!b.dead){at.hit.add(b.id);takeHit(b,a,m,a===P?Math.round(m.damage*(1+upgrades.power*.10)):Math.round(a.damage*(at.name==='smash'?1.23:1)*(a.enraged?1.15:1)));}}}if(a.attack===at&&at.t>=m.duration){a.attack=null;if(a===P&&!P.uses)P.weapon=null;}}
function pick(){let d=drops.filter(d=>d.type!=='heal'&&Math.hypot(d.x-P.x,(d.z-P.z)*1.2)<1.35).sort((a,b)=>Math.hypot(a.x-P.x,a.z-P.z)-Math.hypot(b.x-P.x,b.z-P.z))[0];if(!d){toast('무기 가까이에서 줍기 또는 E',1);return;}if(P.weapon&&P.uses>0)drops.push({x:P.x-.45*P.face,z:P.z,type:P.weapon,uses:P.uses});P.weapon=d.type;P.uses=d.uses??((d.type==='blade'?10:12)+upgrades.skill*2);drops.splice(drops.indexOf(d),1);sfx('pickup');toast((P.weapon==='staff'?'장봉':'목검')+' 획득 · 무기 버튼 또는 L',1.5);}
function nextBossMove(e){let list=e.kind==='staff'?['staff','smash','staff']:e.kind==='kicker'?['kick','kick','palm']:e.kind==='brute'?['smash','punch','smash']:e.kind==='blade'?['blade','kick','blade']:e.kind==='runner'?['hook','kick','upper']:e.kind==='sentinel'?['palm','smash','upper']:['palm','kick','upper','smash'];if(e.enraged)list=[...list,'upper','smash'];return list[(e.bossStep++)%list.length];}
function tick(dt){clock+=dt;toastTime-=dt;if(toastTime<=0)$('toast').classList.remove('show');for(let f of floaters){f.life-=dt;f.y+=dt*.62;}floaters=floaters.filter(f=>f.life>0);for(let q of particles){q.life-=dt;if(q.type==='ink'){q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vy-=8*dt;}}particles=particles.filter(q=>q.life>0);shake=Math.max(0,shake-dt);if(state!=='play'){pressed.clear();return;}
if(hitstop>0){hitstop-=dt;return;}comboTime-=dt;if(comboTime<=0)combo=0;P.chainTime-=dt;if(P.chainTime<=0)P.chain=0;
const sx = Number(isHeld('ArrowRight') || stick.x > 0) - Number(isHeld('ArrowLeft') || stick.x < 0);
const sz = Number(isHeld('ArrowDown') || stick.y > 0) - Number(isHeld('ArrowUp') || stick.y < 0);
if(P.stun<=0&&!P.attack&&P.dodge<=0){P.guard=isHeld('KeyQ')&&P.y<.1;if(sx)P.face=sign(sx);if(pressed.has('ShiftLeft')&&P.y<.1&&!P.guard){P.dodge=.38;P.inv=.4;P.guard=false;P.dodgeDir=sx||P.face;}if(pressed.has('Space')&&P.y<.05&&!P.guard&&P.dodge<=0){P.vy=5.75;P.y=.02;sfx('jump');}if(pressed.has('KeyE')&&P.y<.25)pick();if(!P.guard&&P.dodge<=0){if(pressed.has('KeyR')){if(focus>=100&&attack(P,'burst')){focus=0;P.inv=Math.max(P.inv,.48);toast('필살기 · 먹선 파동',1.0);}else if(focus<100)toast('기력이 100% 필요합니다',.7);}if(isHeld('KeyL')||pressed.has('KeyL'))attack(P,P.weapon&&P.uses?P.weapon:'palm');else if(isHeld('KeyK')||pressed.has('KeyK'))attack(P,'kick');else if(isHeld('KeyJ')||pressed.has('KeyJ')){let move=['punch','hook','upper'][P.chain%3];if(attack(P,move)){P.chain=(P.chain+1)%3;P.chainTime=.95;}}}}
else P.guard=false;
let walkFactor=P.stun>0?0:P.attack?.14:P.guard?.34:1;let d=Math.hypot(sx,sz)||1;let vx=sx/d*P.speed*walkFactor,vz=sz/d*P.speed*.67*walkFactor;if(P.dodge>0){vx=P.dodgeDir*8.3;vz=sz*1.5;}if(P.attack&&P.attack.t<MOVES[P.attack.name].wind+.06)vx+=P.face*.54;
P.x+=vx*dt;P.z+=vz*dt;P.walk=mix(P.walk,clamp(Math.hypot(vx,vz)/P.speed,0,1),clamp(dt*12,0,1));P.phase+=dt*(3+P.walk*7.5);
for(let e of enemies){if(e.dead){e.dead+=dt;continue;}e.cool-=dt;if(e.boss&&!e.enraged&&e.hp<=e.max*.5){e.enraged=true;e.speed*=1.16;toast('BOSS · 2단계 / 공격 강화',1.6);}e.guard=false;let dx=P.x-e.x,dz=P.z-e.z,dist=Math.abs(dx),depth=Math.abs(dz),moving=0;if(e.stun<=0&&!e.attack){e.face=sign(dx);let m=MOVES[e.boss? (e.kind==='master'?'palm':e.move):e.move];let reach=m.range*e.scale;let occupied=enemies.some(o=>o!==e&&!o.dead&&Math.abs(o.x-e.x)<.8&&Math.abs(o.z-e.z)<.48&&Math.abs(o.x-P.x)<dist);if(e.kind==='sentinel'&&depth<.70&&dist<2.35&&e.cool>.22&&e.cool<.85){e.guard=true;}if(depth>.30){let dzMove=clamp(dz,-e.speed*.9*dt,e.speed*.9*dt);e.z+=dzMove;moving+=Math.abs(dzMove)/dt;}if(!e.guard&&(dist>reach*.77||depth>.7)){let speed=e.speed*(occupied?.42:1);e.x+=sign(dx)*Math.min(Math.max(0,dist-.75),speed*dt);moving+=speed;}else if(!e.guard&&e.cool<=0&&depth<.66&&P.y<.95){let move=e.boss?nextBossMove(e):e.move;if(attack(e,move))e.cool=MOVES[move].duration+(e.boss?(e.enraged?rand(.25,.48):rand(.48,.9)):rand(.65,1.25));}}e.walk=mix(e.walk,clamp(moving/e.speed,0,1),clamp(dt*10,0,1));e.phase+=dt*(2+e.walk*7);}
for(let a of [P,...enemies]){if(a.dead)continue;a.stun=Math.max(0,a.stun-dt);a.inv=Math.max(0,a.inv-dt);a.dodge=Math.max(0,a.dodge-dt);a.hitFlash=Math.max(0,a.hitFlash-dt);if(a.y>0||a.vy>0){a.y+=a.vy*dt;a.vy-=15*dt;if(a.y<0){a.y=0;a.vy=0;}}a.x+=a.knock*dt;a.knock*=Math.exp(-9*dt);a.z=clamp(a.z,-1.42,1.42);a.x=clamp(a.x,0,STAGES[stage].length-.25);}
// Keep fighters from occupying the same space; airborne/dodging player can pass.
let live=[P,...enemies.filter(e=>!e.dead)];for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){let a=live[i],b=live[j];if(a.y>.6||b.y>.6||a.dodge>0||b.dodge>0)continue;let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),min=.50*(a.scale+b.scale)/2;if(d<min){let push=(min-d)*.5,ux=d>.001?dx/d:1,uz=d>.001?dz/d:0;a.x-=ux*push;a.z=clamp(a.z-uz*push,-1.42,1.42);b.x+=ux*push;b.z=clamp(b.z+uz*push,-1.42,1.42);}}
P.x=clamp(P.x,0,gate??STAGES[stage].length-.25);for(let a of enemies)a.x=clamp(a.x,0,STAGES[stage].length-.25);tickAttack(P,dt);for(let e of enemies){if(state==='play'&&!e.dead)tickAttack(e,dt);}if(state!=='play'){pressed.clear();updateHud();return;}
for(let i=drops.length-1;i>=0;i--){let d=drops[i];if(d.type==='heal'&&Math.hypot(d.x-P.x,d.z-P.z)<.75&&P.y<.5){P.hp=Math.min(P.max,P.hp+24);drops.splice(i,1);sfx('pickup');toast('체력 +24',1);}}
const alive=enemies.some(e=>!e.dead);if(!alive&&gate!==null&&!bossMade){gate=null;cleared=wave;toast('GO →',1.1);}if(!alive&&!bossMade&&wave<4&&P.x>=[4.0,13.0,22.0,STAGES[stage].length-10][wave])spawnWave(wave);if(!alive&&!bossMade&&wave===4&&gate===null&&P.x>=STAGES[stage].length-5.5)spawnBoss();if(bossMade&&!enemies.some(e=>!e.dead)){score+=500+Math.round(P.hp*5);saveBest();sfx('win');if(stage===STAGES.length-1){state='win';forgetCheckpoint();panel('ALL CLEAR','무림 제패','열 관문을 모두 통과했습니다! 점수 '+score.toLocaleString()+' · 격파 '+kills+'명','다시 도전','ENTER 재시작');}else{state='clear';panel('STAGE CLEAR','관문 돌파','강화 하나를 선택하세요. 다음 관문에서 체력 일부 회복 · 점수 '+score.toLocaleString(),'다음 스테이지','ENTER 선택 확정 및 계속');showUpgrades();}clearInput();}
enemies=enemies.filter(e=>!e.dead||e.dead<.85);cam=mix(cam,clamp(P.x+1.45,2.1,STAGES[stage].length-2.7),1-Math.exp(-dt*5.8));pressed.clear();saveBest();updateHud();}
function updateHud(){let st=STAGES[stage];$('hpText').textContent=Math.ceil(P.hp)+' / '+P.max;$('hpBar').style.width=100*P.hp/P.max+'%';$('hpMeter').setAttribute('aria-valuemax',P.max);$('hpMeter').setAttribute('aria-valuenow',Math.ceil(P.hp));$('focusBar').style.width=focus+'%';$('focusText').textContent=focus>=100?'필살기 준비':'기력 '+Math.floor(focus)+'%';$('focusMeter').setAttribute('aria-valuenow',Math.floor(focus));$('special').classList.toggle('charged',focus>=100);$('stageTotal').textContent=String(STAGES.length).padStart(2,'0');$('stageNum').textContent=String(stage+1).padStart(2,'0');$('stageName').textContent=st.name;$('chapter').textContent='CH.'+String(stage+1).padStart(2,'0');$('score').textContent=String(score).padStart(6,'0');$('best').textContent=String(best).padStart(6,'0');$('weapon').textContent=P.weapon?(P.weapon==='staff'?'장봉':'목검')+' '+P.uses:'맨손';$('combo').textContent=combo>0?'COMBO ×'+combo:'COMBO —';let code=`${cleared}-${wave}-${bossMade}-${state}`;if($('steps').dataset.code!==code){$('steps').dataset.code=code;$('steps').innerHTML=Array.from({length:5},(_,i)=>`<i class="${i<cleared||i===4&&(state==='clear'||state==='win')?'done':i===wave-1&&gate!==null||i===4&&bossMade?'current':''}"></i>`).join('');}let b=enemies.find(e=>e.boss&&!e.dead);$('boss').hidden=!b;if(b){$('bossName').textContent='BOSS · '+st.boss+(b.enraged?' · II':'');$('bossHp').textContent=Math.ceil(b.hp)+' / '+b.max;$('bossBar').style.width=100*b.hp/b.max+'%';}$('objective').textContent=b?'보스를 쓰러뜨리세요':gate!==null?'적을 모두 물리치세요':'오른쪽으로 이동 →';}
// Two-bone IK: fixed-length upper/lower segments, target and bend direction.
function ik(root,target,l1,l2,pole){let delta=sub(target,root),d0=len(delta),dir=d0>.0001?mul(delta,1/d0):V(0,-1,0),d=clamp(d0,Math.abs(l1-l2)+.0001,l1+l2-.0001);let u=norm(sub(pole,mul(dir,dot(pole,dir))));if(len(u)<.1)u=norm(cross(dir,Math.abs(dir[2])<.8?V(0,0,1):V(1,0,0)));let along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));return [add(root,add(mul(dir,along),mul(u,height))),add(root,mul(dir,d))];}
function basePose(a){let w=a.walk,phase=a.phase,s=Math.sin(phase),cs=Math.cos(phase),breathe=Math.sin(clock*3+a.id)*.025;let p={hip:V(-.035*w,1.01-.045*w+Math.abs(cs)*.045*w+breathe,0),chest:V(.06+.12*w,1.64+breathe,0),head:V(.09+.11*w,2.13+breathe,0),frontFoot:V(mix(.29,s*.48,w),.06+Math.max(0,cs)*.25*w,.18),backFoot:V(mix(-.30,-s*.48,w),.06+Math.max(0,-cs)*.25*w,-.20),frontHand:V(mix(.44,-s*.38+.19,w),mix(1.58,1.15+.16*cs,w),.30),backHand:V(mix(.27,s*.38+.16,w),mix(1.48,1.17-.15*cs,w),-.27),twist:0};if(a.y>.07){p.hip[1]-=.12;p.chest[1]-=.12;p.head[1]-=.12;p.frontFoot=V(.46,.52,.18);p.backFoot=V(-.32,.27,-.2);p.frontHand=V(.48,1.75,.30);p.backHand=V(-.25,1.48,-.27);}return p;}
function pose(a){let p=basePose(a);const set=(t,w)=>{for(let k in t){if(k==='twist')p[k]=mix(p[k],t[k],w);else p[k]=lerpV(p[k],t[k],w);}};
if(a.guard){set({hip:V(-.12,.91,0),chest:V(-.02,1.47,0),head:V(.02,1.96,0),frontHand:V(.47,1.87,.24),backHand:V(.38,1.73,-.18),frontFoot:V(.38,.06,.18),backFoot:V(-.37,.06,-.2)},1);}
else if(a.dodge>0){let f=Math.sin(Math.PI*clamp(a.dodge/.38,0,1));set({hip:V(-.18,.66,0),chest:V(.35,1.05,0),head:V(.73,1.34,0),frontHand:V(.70,.91,.25),backHand:V(.08,.73,-.27),frontFoot:V(.55,.08,.20),backFoot:V(-.62,.09,-.2)},.8+.2*f);}
else if(a.stun>0){set({hip:V(-.05,.94,0),chest:V(-.31,1.52,0),head:V(-.52,1.96,0),frontHand:V(.05,1.13,.37),backHand:V(-.53,1.24,-.3),frontFoot:V(.27,.06,.18),backFoot:V(-.42,.06,-.2)},.9);}
else if(a.attack){let m=MOVES[a.attack.name],t=a.attack.t,n=a.attack.name;let wind=smooth(t/m.wind),strike=smooth((t-m.wind)/(Math.max(.03,(m.end-m.wind)*.48))),recover=smooth((t-m.end)/(m.duration-m.end));let ready={hip:V(-.13,.94,0),chest:V(-.18,1.56,0),head:V(-.16,2.07,0),frontFoot:V(.35,.06,.18),backFoot:V(-.43,.06,-.2),frontHand:V(-.28,1.47,.30),backHand:V(.32,1.62,-.28),twist:-.15};let impact={hip:V(.17,.99,0),chest:V(.29,1.61,0),head:V(.34,2.11,0),frontFoot:V(.43,.06,.18),backFoot:V(-.43,.06,-.2),frontHand:V(1.13,1.68,.10),backHand:V(.18,1.49,-.23),twist:.24};
if(n==='hook'){ready.frontHand=V(.30,1.7,.27);ready.backHand=V(-.52,1.52,-.30);ready.twist=.18;impact.frontHand=V(.24,1.52,.26);impact.backHand=V(1.11,1.58,.22);impact.twist=-.22;}
if(n==='upper'){ready.hip=V(-.13,.78,0);ready.chest=V(-.08,1.35,0);ready.head=V(-.05,1.84,0);ready.frontHand=V(-.15,.94,.3);impact.hip=V(.14,1.05,0);impact.chest=V(.28,1.71,0);impact.head=V(.31,2.21,0);impact.frontHand=V(.87,2.39,.22);impact.twist=.28;}
if(n==='kick'){ready.hip=V(-.12,.98,0);ready.chest=V(-.35,1.56,0);ready.head=V(-.39,2.06,0);ready.frontFoot=V(.35,.78,.20);ready.frontHand=V(.03,1.72,.30);impact.hip=V(.13,1.03,0);impact.chest=V(-.20,1.62,0);impact.head=V(-.29,2.11,0);impact.frontFoot=V(1.23,1.33,.12);impact.backFoot=V(-.31,.06,-.15);impact.frontHand=V(-.56,1.42,.35);impact.backHand=V(.39,1.57,-.25);impact.twist=.3;}
if(n==='palm'||n==='burst'){ready.frontHand=V(-.14,1.33,.34);ready.backHand=V(-.31,1.38,-.22);impact.frontHand=V(1.10,1.62,.21);impact.backHand=V(1.06,1.53,-.12);impact.hip=V(.24,.94,0);impact.chest=V(.35,1.56,0);impact.head=V(.4,2.05,0);if(n==='burst'){ready.frontHand=V(.35,1.55,.15);ready.backHand=V(.25,1.55,-.15);impact.frontHand=V(.75,1.70,.72);impact.backHand=V(-.65,1.70,-.60);impact.chest=V(.02,1.70,0);impact.head=V(.04,2.18,0);}}
if(n==='staff'||n==='blade'||n==='smash'){ready.frontHand=V(-.26,2.16,.29);ready.backHand=V(.22,1.62,-.25);ready.head=V(-.11,2.1,0);impact.frontHand=V(1.05,1.30,.18);impact.backHand=V(.58,1.39,-.20);impact.chest=V(.30,1.47,0);impact.head=V(.38,1.98,0);impact.hip=V(.18,.91,0);impact.twist=.25;}
set(ready,wind);set(impact,strike);if(recover>0){let b=basePose(a);set(b,recover);}}
return p;}
function fighterDraw(a){let s=a.scale,face=a.face,col=a.kind==='hero'?INK:a.kind==='brute'?.105:.16,p=pose(a),fall=a.dead?Math.min(1,a.dead/.38):0;let tilt=fall*1.48*face;function world(q){let x=q[0]*face*s,y=q[1]*s,z=q[2]*s;return V(a.x+x*Math.cos(tilt)+y*Math.sin(tilt),a.y+.04+x*-Math.sin(tilt)+y*Math.cos(tilt),a.z+z);}
if(!a.dead||a.dead<.7){let r=(a.kind==='hero'?.47:.45)*s*(1-a.y*.11);disc(a.x,.013,a.z,r,.25*s,a.dead?.90:.79+a.y*.07);}
let hip=p.hip,chest=p.chest,head=p.head;let shoulderF=add(chest,V(-p.twist*.35,0,.19)),shoulderB=add(chest,V(p.twist*.35,0,-.19)),hipF=add(hip,V(0,0,.14)),hipB=add(hip,V(0,0,-.14));let [kF,fF]=ik(hipF,p.frontFoot,.55,.55,V(1,0,.15)),[kB,fB]=ik(hipB,p.backFoot,.55,.55,V(1,0,-.15)),[eF,hF]=ik(shoulderF,p.frontHand,.46,.44,V(-.5,-1,.35)),[eB,hB]=ik(shoulderB,p.backHand,.46,.44,V(-.5,-1,-.35));
let thick=(a.kind==='brute'?.088:a.kind==='hero'?.065:.061)*s;function limb(root,j,end,width,shade){let r=world(root),q=world(j),t=world(end);tube(r,q,width,shade);tube(q,t,width*.94,shade);sphere(q,width,shade,0,true);sphere(t,width*1.12,shade,0,true);}
let rear=Math.min(.42,col+.15);limb(hipB,kB,fB,thick*1.02,rear);tube(world(fB),world(add(fB,V(.18,-.015,0))),thick*.91,rear);limb(shoulderB,eB,hB,thick*.94,rear);
tube(world(hip),world(chest),thick*1.07,col);tube(world(chest),world(add(head,V(0,-.22,0))),thick*.76,col);tube(world(shoulderF),world(shoulderB),thick*.78,col);tube(world(hipF),world(hipB),thick*.74,col);limb(hipF,kF,fF,thick*1.04,col);tube(world(fF),world(add(fF,V(.18,-.015,0))),thick*.92,col);limb(shoulderF,eF,hF,thick*.95,col);
let h=world(head),r=.325*s*(a.boss?1.05:1);let fill=a.kind==='blade'?.15:a.kind==='kicker'?.86:a.kind==='brute'?.78:a.kind==='runner'?.91:a.kind==='sentinel'?.69:.99;sphere(h,r,fill,1,false); // Head stays circular from the viewing angle.
// Face details on the front hemisphere. Small brow strokes, distinct band for enemy classes.
const brow=a.kind==='blade'?.96:INK;let headCoord=(x,y,z)=>world(add(head,V(x*(a.boss?1.05:1),y*(a.boss?1.05:1),z*(a.boss?1.05:1))));
function eye(x,y,z,ang){let e=headCoord(x,y,z);let q=headCoord(x+.057,y+ang,z-.025);tube(e,q,.018*s,brow,5);}
if(!a.dead){eye(.07,.045,.315,-.025);eye(.23,.052,.213,-.024);if(a.kind==='hero'){tube(headCoord(.13,-.12,.271),headCoord(.21,-.11,.233),.014*s,INK,5);tube(headCoord(-.22,.13,.22),headCoord(-.34,.14,.17),.027*s,INK,5);tube(headCoord(-.33,.14,.17),headCoord(-.53,.06+.04*Math.sin(clock*9),.15),.027*s,INK,5);}else if(a.kind==='staff'||a.boss){tube(headCoord(-.24,.15,.20),headCoord(0,.18,.29),.036*s,INK,5);tube(headCoord(0,.18,.29),headCoord(.25,.15,.18),.036*s,INK,5);if(a.boss){tube(headCoord(-.21,.24,.15),headCoord(.20,.24,.17),.025*s,INK,5);}}}
if(a.weapon){let n=a.attack?.name,t=a.attack?.t||0,m=MOVES[n],strike=m&&['staff','blade'].includes(n)?smooth((t-m.wind)/.11)*(1-smooth((t-m.end)/(m.duration-m.end))):0,wind=m&&['staff','blade'].includes(n)?smooth(t/m.wind)*(1-smooth((t-m.wind)/.13)):0;let angle=m&&['staff','blade'].includes(n)?mix(mix(1.05,2.22,wind),-.18,strike):1.04;let dir=V(Math.cos(angle),Math.sin(angle),.12),length=a.weapon==='staff'?1.32:1.06;let tip=add(hF,mul(dir,length)),base=add(hF,mul(dir,-.26));tube(world(base),world(tip),(a.weapon==='staff'?.035:.045)*s,INK,8);if(a.weapon==='blade'){tube(world(add(hF,V(0,-.11,.12))),world(add(hF,V(0,.11,-.12))),.035*s,INK,6);tube(world(add(hF,mul(dir,.25))),world(tip),.024*s,.68,6);}else{for(let f of [-.18,.12,1.23])tube(world(add(hF,mul(dir,f))),world(add(hF,mul(dir,f+.06))),.043*s,.48,6);}}
if(a.kind==='runner'){tube(headCoord(-.15,.22,.23),headCoord(.19,.22,.19),.025*s,INK,6);}if(a.kind==='sentinel'){tube(world(V(.05,1.45,.22)),world(V(.05,1.76,.22)),.11*s,.38,6);}if(a.boss&&a.enraged){tube(headCoord(-.25,.11,.22),headCoord(.23,.11,.22),.027*s,INK,6);}if(a.guard){let q=world(V(.45,1.56,.05));disc(q[0],.025,q[2],.34,.21,.66);}}
// Original environments, built from 3D primitives in ink and paper tones.
function environment(camera){let st=STAGES[stage],lo=Math.floor((camera-halfW-4)/4)*4,hi=Math.ceil((camera+halfW+4)/4)*4;box(camera,-.105,0,(halfW+6)*2,.20,7.3,.955);box(camera,-.18,3.48,(halfW+6)*2,.28,.16,.19);box(camera,.015,-1.63,(halfW+6)*2,.025,.045,.53);box(camera,.015,1.65,(halfW+6)*2,.025,.045,.53);for(let x=lo;x<=hi;x+=1.5)box(x,.004,0,.013,.008,6.8,.79);for(let z of [-3.3,-2.4,0,2.4,3.3])box(camera,.006,z,(halfW+6)*2,.008,.012,.83);
let mode=stage;box(camera,1.42,-3.58,(halfW+6)*2,2.85,.11,mode===1?.975:.94);
if(mode===0||mode===4){box(camera,.23,-3.4,(halfW+6)*2,.10,.18,.30);box(camera,2.8,-3.4,(halfW+6)*2,.13,.18,.20);for(let x=lo;x<=hi;x+=4){box(x,1.43,-3.35,.13,2.85,.23,.20);box(x+2,1.55,-3.44,2.70,1.57,.08,.97,true);for(let i=1;i<=4;i++)box(x+.65+i*.54,1.55,-3.37,.025,1.56,.04,.55);for(let y of [1.16,1.55,1.94])box(x+2,y,-3.37,2.70,.025,.04,.55);if(mode===4){box(x+2,2.51,-3.32,.65,.30,.10,.20);}}}
if(mode===1){for(let x=lo;x<hi;x+=1.1){let h=2.35+.5*Math.sin(x*1.8),lean=.16*Math.sin(x*2.2);tube(V(x,0,-3.1),V(x+lean,h,-3.1),.045,.31,6);for(let y=.48;y<h;y+=.53){tube(V(x+lean*y/h,y,-3.1),V(x+lean*y/h-.55,y+.32,-3.18),.019,.40,5);tube(V(x+lean*y/h,y,-3.1),V(x+lean*y/h+.48,y+.28,-3.18),.018,.41,5);}}box(camera,.23,-3.42,(halfW+6)*2,.13,.15,.38);}
if(mode===2){for(let row=0;row<6;row++){let y=.24+row*.47;box(camera,y,-3.45,(halfW+6)*2,.025,.05,.57);for(let x=lo+row%2*.75;x<hi;x+=1.5)box(x,y-.23,-3.44,.018,.47,.04,.58);}for(let x=lo;x<hi;x+=8){box(x+2,1.13,-3.32,1.18,2.27,.12,.27,true);box(x+2,1.13,-3.23,1.02,2.12,.10,.88);tube(V(x+2,.12,-3.14),V(x+2,2.16,-3.14),.021,.42);}}
if(mode===3){box(camera,1.12,-3.40,(halfW+6)*2,.12,.20,.25);box(camera,.50,-3.38,(halfW+6)*2,1.0,.18,.92);for(let x=lo;x<hi;x+=2.0){box(x,.65,-3.25,.12,1.3,.21,.28);for(let j=0;j<5;j++)tube(V(x+j*.4,1.20,-3.32),V(x+j*.4,1.51,-3.95),.024,.47,5);}sphere(V(camera+3,3.42,-7),.67,.93,1,false,V(1,1,.15));}
if(mode===5){box(camera,.48,-3.25,(halfW+6)*2,.12,.2,.40);for(let x=lo;x<hi;x+=2){box(x,.5,-3.25,.10,1.0,.13,.26);for(let k=0;k<3;k++)tube(V(x-.65,.16+k*.10,-3.35),V(x+.75,.16+k*.10,-3.35),.012,.63,4);}for(let x=lo;x<hi;x+=7){tube(V(x,0,-3.8),V(x,2.65,-3.8),.045,.28);tube(V(x,2.65,-3.8),V(x+1.4,2.05,-3.8),.025,.45);}}
if(mode===6){for(let x=lo;x<hi;x+=3.5){box(x,1.18,-3.36,2.8,2.36,.14,.91,true);box(x,2.51,-3.19,3.1,.18,.63,.23);box(x,1.15,-3.20,2.15,.16,.25,.48);tube(V(x+.95,2.42,-3.01),V(x+.95,2.04,-3.01),.013,.17);sphere(V(x+.95,1.91,-3.01),.16,.98,1,false,V(.85,1.22,.85));}}
if(mode===7||mode===9){for(let x=lo-4;x<hi+4;x+=4){let h=(mode===9?3.4:2.75)+.5*Math.sin(x*.63);tube(V(x-2,.22,-3.46),V(x,h,-3.46),.036,.46,5);tube(V(x,h,-3.46),V(x+2.6,.45,-3.46),.036,.46,5);tube(V(x-.56,h-.62,-3.43),V(x+.63,h-.67,-3.43),.026,.73,5);}if(mode===9){for(let x=lo;x<hi;x+=7){box(x,1.42,-3.20,.15,2.84,.24,.19);box(x+2.8,1.42,-3.20,.15,2.84,.24,.19);box(x+1.4,2.72,-3.15,3.35,.19,.35,.19);box(x+1.4,2.39,-3.15,3.0,.11,.30,.29);}}else{for(let x=lo;x<hi;x+=2.5){box(x,.12,-2.8,.85,.20,.55,.98,true);}}}
if(mode===8){for(let x=lo;x<hi;x+=4){let h=1.2+.65*(1+Math.sin(x*.57));box(x,h/2,-3.28,1.48,h,.27,.70,true);for(let y=.35;y<h;y+=.42)box(x,y,-3.11,1.48,.018,.035,.43);box(x+1.8,.13,-2.7,.66,.23,.43,.68,true);}box(camera,.23,-3.43,(halfW+6)*2,.10,.16,.29);}
if(gate!==null){for(let z=-1.62;z<=1.65;z+=.34)box(gate+.20,.032,z,.09,.025,.18,.23);}
for(let x of [0,st.length]){if(Math.abs(x-camera)<halfW+2){box(x,1.4,-2.9,.28,2.8,.34,.16);box(x,2.78,-1.5,.35,.22,3.15,.20);}}
}
function dropDraw(d){let h=.13+Math.sin(clock*4+d.x)*.045;disc(d.x,.02,d.z,.36,.17,.83);if(d.type==='heal'){box(d.x,h+.13,d.z,.26,.26,.23,.98,true);box(d.x,h+.13,d.z+.13,.16,.046,.018,.12);box(d.x,h+.13,d.z+.14,.046,.16,.018,.12);}else{let r=d.type==='staff'?.62:.45;let a=V(d.x-r,h,d.z-.16),b=V(d.x+r,h+.08,d.z+.16);tube(a,b,.045,INK,8);if(d.type==='blade'){tube(V(d.x-.28,h-.06,d.z+.03),V(d.x-.28,h+.12,d.z-.22),.04,INK);tube(V(d.x-.15,h+.02,d.z-.09),b,.029,.68);}}}
let width=1,height=1,dpr=1,halfW=6,halfH=3.10,focusY=1.46,angle=.17,cos=Math.cos(angle),sin=Math.sin(angle),renderCam=0;
function resize(){let r=$('arena').getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,1.75);width=Math.max(1,Math.round(r.width*dpr));height=Math.max(1,Math.round(r.height*dpr));if(C.width!==width||C.height!==height){C.width=F.width=width;C.height=F.height=height;if(gl)gl.viewport(0,0,width,height);}let aspect=width/height;halfH=Math.max(2.62,3.30/aspect);halfW=halfH*aspect;}
if(typeof ResizeObserver==='function'){try{new ResizeObserver(resize).observe($('arena'));}catch(e){console.warn('ResizeObserver:',e);}}
addEventListener('resize',resize);resize();
function project(x,y,z){return [(x-renderCam)/halfW*width/2+width/2, height/2-(cos*(y-focusY)-sin*z)/halfH*height/2];}
function text2d(x,y,text,size=12,col='#191919',align='center'){ctx.font=`800 ${size*dpr}px system-ui, sans-serif`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineWidth=3*dpr;ctx.strokeStyle='#fafaf7';ctx.strokeText(text,x,y);ctx.fillStyle=col;ctx.fillText(text,x,y);}
function overlays(){ctx.clearRect(0,0,width,height);if(state==='menu')return;for(let d of drops){let [x,y]=project(d.x,.40,d.z);if(x<0||x>width)continue;let near=Math.hypot(P.x-d.x,P.z-d.z)<1.35;let name=d.type==='heal'?'+ 체력':d.type==='staff'?'장봉':'목검';text2d(x,y-8*dpr,(near&&d.type!=='heal'?'[E] ':'')+name,near?12:10,'#555');}for(let e of enemies){if(e.dead)continue;let [x,y]=project(e.x,e.y+2.65*e.scale,e.z);if(x<0||x>width)continue;if(!e.boss){let w=26*dpr;ctx.fillStyle='#ffffff';ctx.fillRect(x-w/2-1,y-4,w+2,5*dpr+2);ctx.fillStyle='#c8c8c2';ctx.fillRect(x-w/2,y-3,w,4*dpr);ctx.fillStyle='#222';ctx.fillRect(x-w/2,y-3,w*e.hp/e.max,4*dpr);}if(e.attack&&e.attack.t<MOVES[e.attack.name].wind){text2d(x,y-17*dpr,'!',18,'#151515');}if(e.boss)text2d(x,y-1*dpr,'BOSS',10);}
for(let q of particles){if(q.type==='ring'){let [x,y]=project(q.x,q.y,q.z),r=q.range*(1-q.life/q.max+.25)*height/(halfH*2);ctx.globalAlpha=clamp(q.life/q.max,0,1);ctx.strokeStyle='#171717';ctx.lineWidth=3*dpr;ctx.beginPath();ctx.ellipse(x,y,r,Math.max(2,r*.40),0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;continue;}if(q.type!=='slash')continue;let a=project(q.x+q.dir*.65,q.y+.47,q.z),b=project(q.x+q.dir*q.range,q.y,q.z),c=project(q.x+q.dir*.78,q.y-.5,q.z);ctx.globalAlpha=clamp(q.life/q.max,0,1)*.72;ctx.strokeStyle='#222';ctx.lineWidth=3*dpr;ctx.beginPath();ctx.moveTo(...a);ctx.quadraticCurveTo(b[0]+q.dir*16*dpr,b[1],...c);ctx.stroke();ctx.globalAlpha=1;}
for(let f of floaters){let [x,y]=project(f.x,f.y,f.z);ctx.globalAlpha=clamp(f.life/.18,0,1);text2d(x,y,f.text,f.text==='BOSS DOWN'?19:15);ctx.globalAlpha=1;}if(gate!==null){let [x,y]=project(gate+.2,.10,0);if(x>30&&x<width-30)text2d(x,y+17*dpr,'LOCK',10,'#666');}else if(state==='play'){let [x,y]=project(P.x+2.5,.05,1.9);if(x<width-15)text2d(x,y+15*dpr,'GO →',12,'#6a6a63');}}
const demo=[fighter('staff',4.1,-.45),fighter('blade',6.5,.70),fighter('brute',7.6,-.85)];demo[0].attack={name:'staff',t:.14};demo[1].guard=true;demo[2].face=-1;
// CPU projection fallback: same 3D world and joint positions; primitive depth ordering.
function canvasFlush(sort=false){let g=fallback;if(!g)return;if(sort)drawList.sort((a,b)=>a.depth-b.depth);const px=height/(halfH*2),color=n=>{let v=Math.round(clamp(n,0,1)*255);return `rgb(${v},${v},${v})`;};function poly(points,col,edge){g.beginPath();points.forEach((p,i)=>{let q=project(...p);i?g.lineTo(...q):g.moveTo(...q);});g.closePath();g.fillStyle=color(col);g.fill();if(edge){g.strokeStyle='#555';g.lineWidth=Math.max(1,dpr);g.stroke();}}
for(let o of drawList){primitiveCount++;if(o.type==='tube'){let a=project(...o.a),b=project(...o.b);g.strokeStyle=color(o.col);g.lineWidth=Math.max(.75,o.r*2*px);g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();}else if(o.type==='sphere'){let [x,y]=project(...o.p),r=o.r*px;g.beginPath();g.ellipse(x,y,r*o.scale[0],r*Math.sqrt((cos*o.scale[1])**2+(sin*o.scale[2])**2),0,0,Math.PI*2);g.fillStyle=color(o.col);g.fill();if(o.mode===1){g.strokeStyle=color(INK);g.lineWidth=Math.max(1,r*.13);g.stroke();}}else if(o.type==='disc'){let [x,y]=project(o.x,o.y,o.z);g.fillStyle=color(o.col);g.beginPath();g.ellipse(x,y,o.rx*px,Math.max(1,o.rz*sin*px),0,0,Math.PI*2);g.fill();}else{let {x,y,z,w,h,d,col,edge}=o,a=V(x-w/2,y-h/2,z+d/2),b=V(x+w/2,y-h/2,z+d/2),c=V(x+w/2,y+h/2,z+d/2),e=V(x-w/2,y+h/2,z+d/2),f=V(x-w/2,y+h/2,z-d/2),j=V(x+w/2,y+h/2,z-d/2);poly([a,b,c,e],col,edge);poly([e,c,j,f],Math.min(1,col+.035),edge);}}drawList=[];}
function render(){renderCam=(state==='menu'?4.1:cam)+(shake>0?Math.sin(clock*115)*shake*.4:0);vi=0;primitiveCount=0;drawList=[];if(fallback){fallback.fillStyle='#fbfbf7';fallback.fillRect(0,0,width,height);}environment(renderCam);if(fallback)canvasFlush(false);if(state==='menu'){let h={...P,x:4.85,z:.5,face:1,attack:{name:'kick',t:.275}};let e={...demo[0],x:6.55,z:.5,stun:.15,attack:null};fighterDraw(h);fighterDraw(e);fighterDraw({...demo[2],x:7.75,z:-.75});}else{for(let d of drops)dropDraw(d);for(let a of [...enemies,P])fighterDraw(a);for(let q of particles){if(q.type==='ink'&&q.y>0){let r=q.size*clamp(q.life/.13,0,1);tube(V(q.x,q.y,q.z),V(q.x-q.vx*.035,q.y-q.vy*.035,q.z-q.vz*.035),r,INK,5);}}}
if(gl){gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.uniform4f(uCam,renderCam,focusY,halfW,halfH);gl.uniform2f(uAngle,cos,sin);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,vi),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,vi/8);}else canvasFlush(true);overlays();}
P=newPlayer();stageInit(0);state='menu';let last=performance.now(),acc=0;const DT=1/60;
function recoverRenderer(reason){switchToCanvas(reason);resize();}
if(gl)C.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!gl)return;try{recoverRenderer('WebGL 컨텍스트 손실');}catch(err){window.__inkBootFail(err);}});
function drawFrame(){
 try{render();}catch(err){if(!gl)throw err;recoverRenderer(err.message||err);render();}
}
function frame(now){
 if(document.documentElement.dataset.inkStatus!=='ready')return;
 try{let d=clamp((now-last)/1000,0,.1);last=now;if(state==='play'){acc+=d;while(acc>=DT){tick(DT);acc-=DT;}}else{acc=0;if(state==='menu'){clock+=d;P.phase+=d*3;}}drawFrame();}
 catch(err){window.__inkBootFail(err);return;}
 requestAnimationFrame(frame);
}
// Only enable the Start button after a real frame has been drawn.
try{drawFrame();document.documentElement.dataset.inkStatus='ready';$('primary').innerHTML='게임 시작 <span>→</span>';$('primary').disabled=false;$('panelHint').textContent='ENTER 새 게임 · 키보드 및 터치 지원';menuExtras();requestAnimationFrame(frame);}catch(err){window.__inkBootFail(err);return;}
// Explicit test harness enabled only with ?test=1; not present in normal gameplay.
if(new URLSearchParams(location.search).get('test')==='1')window.__inkTest={snapshot:()=>({state,stage,score,focus,upgrades:{...upgrades},checkpoint:checkpoint?{...checkpoint}:null,saveAvailable,kills,wave,cleared,gate,bossMade,combo,best,player:{x:P.x,z:P.z,y:P.y,hp:P.hp,max:P.max,weapon:P.weapon,uses:P.uses,attack:P.attack?.name||null,guard:P.guard,dodge:P.dodge,face:P.face},enemies:enemies.map(e=>({id:e.id,kind:e.kind,x:e.x,z:e.z,hp:e.hp,max:e.max,dead:e.dead,boss:e.boss,enraged:e.enraged,guard:e.guard,attack:e.attack?.name||null})),drops:drops.map(d=>({...d})),vertices:vi/8,primitives:primitiveCount,renderer:gl?'WebGL':'Canvas 3D fallback',glError:gl?gl.getError():0}),step:(n=1)=>{for(let i=0;i<n;i++)tick(DT);render();},start,stageInit,action,pause,keys,pressed,place:(x,z)=>{P.x=x;P.z=z;},spawn:(kind,x,z,boss=false)=>{let e=fighter(kind,x,z,boss);enemies.push(e);return e.id;},player:()=>P,enemy:id=>enemies.find(e=>e.id===id),attack,ik,finishWave:()=>{for(let e of enemies)if(!e.dead)takeHit(e,P,MOVES.palm,e.hp);},setState:s=>{state=s;},setFocus:n=>{focus=clamp(n,0,100);updateHud();},stageData:()=>STAGES.map(s=>({name:s.name,length:s.length,hp:s.hp,waves:s.waves.length})),render};
})();

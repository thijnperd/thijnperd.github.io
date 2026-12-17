import {clips} from '../src/pierre/pierre.js';
import {createPierreView,lights,surfaces} from '../src/pierre/view.js';

const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults={motion:'Idle',face:'Happy',light:'Daylight',style:'Pierre',amount:40,pixel:5,angle:12};
const state={...defaults};
let phase=0,playing=!reduced;
let view;
try{
  view=createPierreView(canvas);
}catch(error){
  $('error').hidden=false;
  throw error;
}
let dirty=true;
new ResizeObserver(()=>{
  view.resize(canvas.clientWidth,canvas.clientHeight);
  dirty=true;
}).observe(canvas);
const choices={motion:Object.keys(clips),face:['Happy','Curious','Surprised','Sleepy'],light:Object.keys(lights),style:Object.keys(surfaces)};
for(const [group,items] of Object.entries(choices)){
  for(const name of items){
    const button=document.createElement('button');
    button.textContent=name;
    if(group==='light')button.style.setProperty('--swatch','linear-gradient('+lights[name].slice(0,2).join(',')+')');
    button.onclick=()=>{
      state[group]=name;
      if(group==='motion')phase=0;
      if(group==='style'){
        [state.amount,state.pixel]=surfaces[name];
      }
      update();
    };
    $(group).append(button);
  }
}
function update(){
  dirty=true;
  const [sky,glow]=lights[state.light];
  const stage=$('stage').style;
  stage.setProperty('--sky',sky);
  stage.setProperty('--glow',glow);
  stage.setProperty('--text',state.light==='Midnight'?'#fff':'#293250');
  view.light(state.light);
  for(const group in choices){
    for(const button of $(group).children)button.setAttribute('aria-pressed',button.textContent===state[group]);
  }
  $('take').textContent='0'+(choices.motion.indexOf(state.motion)+1)+' / '+state.motion;
  for(const [id,unit] of Object.entries({amount:'%',pixel:' px',angle:'°'})){
    $(id).value=state[id];
    $(id+'Val').value=state[id]+unit;
  }
  $('play').textContent=playing?'Ⅱ':'▶';
  $('play').setAttribute('aria-label',playing?'Pause':'Play');
}
for(const id of ['amount','pixel','angle']){
  $(id).oninput=()=>{
    state[id]=+$(id).value;
    if(id!=='angle')state.style='Custom';
    update();
  };
}
$('play').onclick=()=>{playing=!playing;update()};
$('frame').oninput=()=>{playing=false;phase=$('frame').value/1000;update()};
$('sheet').onclick=()=>document.querySelector('dialog').showModal();
$('close').onclick=()=>document.querySelector('dialog').close();
function compare(on){
  $('reference').hidden=!on;
  $('stage').classList.toggle('split',on);
  $('compare').setAttribute('aria-pressed',on);
  if(on)state.angle=0;
  update();
}
$('compare').onclick=()=>compare($('reference').hidden);
$('reset').onclick=()=>{
  Object.assign(state,defaults);
  phase=0;
  playing=!reduced;
  $('speed').value='1×';
  compare(false);
};
let start;
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  start={x:e.clientX,angle:state.angle};
};
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId)||!start)return;
  state.angle=Math.round(((start.angle+(e.clientX-start.x)*.65)%360+540)%360-180);
  update();
};
update();
let last=performance.now();
function render(now){
  const delta=Math.min(.25,(now-last)/1000);
  last=now;
  if(!playing&&!dirty)return;
  dirty=false;
  const duration=clips[state.motion];
  if(playing)phase=(phase+delta*parseFloat($('speed').value)/duration)%1;
  $('frame').value=Math.round(phase*1000);
  $('time').value=(phase*duration).toFixed(2)+' / '+duration.toFixed(2)+'s';
  view.draw(state,phase);
}
view.animate(render);


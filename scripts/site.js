import {enableHands} from './hands.js';
import {createLab} from './motion.js';
import {makeChannel} from './audio.js';
import {makeCover} from './covers.js';

const ids=['impact','tension'],players={};
const root=document.querySelector('#players'),labButton=document.querySelector('#labplay'),message=document.querySelector('#message');
const quiet={bands:[0,0,0],level:0,wave:null};
const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
let mode='impact',context,request=0;
for(const id of ids){
 const name=id.toUpperCase(),row=document.createElement('article');
 row.className='player '+id;
 row.innerHTML=`<div class="cover"><button class="art-toggle" aria-label="Play ${name} artwork"><canvas aria-hidden="true"></canvas></button><span class="keywords">${id==='impact'?'Force. Collision. Energy.':'Suspension. Pressure. Release.'}</span><h3>${name}</h3></div>
 <div class="deck"><button class="play" aria-label="Play ${name}">▶</button><span class="state"></span><span class="time"></span>
 <input class="seek" type="range" min="0" max="100" step=".01" value="0" aria-label="Seek ${name}">
 <label class="volume">Volume <input type="range" min="0" max="1" step=".01" value=".8" style="--fill:80%" aria-label="${name} volume"></label><a class="explore" href="#lab">Explore ${id==='impact'?'Impact':'Tension'}</a></div>`;
 root.append(row);
 const audio=new Audio('Rebrand/Audio/Streb_'+id[0].toUpperCase()+id.slice(1)+'.mp3');
 audio.preload='metadata';
 const p=players[id]={audio,row,seek:row.querySelector('.seek'),button:row.querySelector('.play'),time:row.querySelector('.time'),volume:.8,cover:makeCover(row.querySelector('canvas'),id)};
 p.button.onclick=()=>toggle(id);
 row.querySelector('.art-toggle').onclick=()=>toggle(id);
 row.querySelector('.explore').onclick=()=>switchMode(id);
 p.seek.oninput=()=>{if(Number.isFinite(audio.duration))audio.currentTime=audio.duration*p.seek.value/100;update()};
 row.querySelector('.volume input').oninput=e=>{p.volume=Number(e.target.value);e.target.style.setProperty('--fill',p.volume*100+'%');p.channel?.volume(p.volume)};
 function update(){p.time.textContent=fmt(audio.currentTime)+' / '+(Number.isFinite(audio.duration)?fmt(audio.duration):'–:––');p.seek.value=audio.duration?100*audio.currentTime/audio.duration:0;p.seek.style.setProperty('--fill',p.seek.value+'%')}
 for(const event of ['loadedmetadata','durationchange','timeupdate','seeked'])audio.addEventListener(event,update);
 for(const event of ['play','pause','ended'])audio.addEventListener(event,sync);
 audio.addEventListener('error',()=>message.textContent=name+' could not be loaded.');
 update();
}
function select(id){if(id!==mode){lab.reset();mode=id}document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));sync()}
function sync(){
 for(const id of ids){const p=players[id],playing=!p.audio.paused;
 p.row.querySelector('.art-toggle').setAttribute('aria-label',(playing?'Pause ':'Play ')+id.toUpperCase()+' artwork');
 p.row.dataset.playing=playing;p.button.textContent=playing?'Ⅱ':'▶';
 p.row.querySelector('.state').textContent=playing?'Playing':id===mode?'Selected · Paused':'Paused';
 p.button.setAttribute('aria-label',(playing?'Pause ':'Play ')+id.toUpperCase())}
 labButton.textContent=(players[mode].audio.paused?'Play ':'Pause ')+mode
}
async function start(id){
 const token=++request;ids.filter(key=>key!==id).forEach(key=>players[key].audio.pause());select(id);const p=players[id];
 try{context??=new AudioContext();p.channel??=makeChannel(context,context.createMediaElementSource(p.audio),p.volume);
 await Promise.all([context.resume(),p.audio.play()]);if(token===request)message.textContent=''}
 catch{if(token===request){p.audio.pause();message.textContent='Playback interrupted. Press play to try again.'}}
}
function toggle(id){if(players[id].audio.paused)start(id);else{request++;players[id].audio.pause()}}
function switchMode(id){if(id===mode)return;if(!players[mode].audio.paused)start(id);else{request++;select(id)}}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode));
labButton.onclick=()=>toggle(mode);
const lab=createLab(document.querySelector('#motion'),()=>mode,(band,strength)=>players[mode].channel?.focus(band,strength));
enableHands(lab);
document.querySelector('#reset').onclick=lab.reset;
const instrument=document.querySelector('#instrument'),full=document.querySelector('#full');
function expanded(){return document.fullscreenElement===instrument||instrument.classList.contains('expanded')}
function showFullscreenState(){full.textContent=expanded()?'Exit fullscreen':'Fullscreen';full.setAttribute('aria-pressed',String(expanded()))}
function fallback(value){instrument.classList.toggle('expanded',value);document.body.style.overflow=value?'hidden':'';showFullscreenState()}
full.onclick=async()=>{
 if(document.fullscreenElement){await document.exitFullscreen();return}
 if(expanded()){fallback(false);return}
 try{await instrument.requestFullscreen()}catch{fallback(true)}
 showFullscreenState()
};
document.addEventListener('fullscreenchange',showFullscreenState);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&instrument.classList.contains('expanded'))fallback(false)});
window.addEventListener('blur',lab.reset);
document.addEventListener('visibilitychange',()=>{if(document.hidden)lab.reset()});
const visible = new Set();
const tracks = Object.values(players);
const stage = document.querySelector('.stage');
const observer = new IntersectionObserver(entries => {
 for(const e of entries){if(e.isIntersecting)visible.add(e.target);else visible.delete(e.target)}
}, {rootMargin:'80px'});
for(const element of [stage,...tracks.map(p=>p.row)])observer.observe(element);
const film=document.querySelector('.film-frame video');
const logo=document.querySelector('logo-motion');
function exclusive(media){
 const sources=[film,logo.shadowRoot?.querySelector('video'),...tracks.map(p=>p.audio)];
 for(const source of sources)if(source && source!==media && !source.paused)source.pause();
}
for(const source of [film,...tracks.map(p=>p.audio)])source.addEventListener('play',()=>exclusive(source));
customElements.whenDefined('logo-motion').then(()=>{
 const video=logo.shadowRoot.querySelector('video');
 video.addEventListener('play',()=>exclusive(video));
});
let previous=0;
function animate(now){requestAnimationFrame(animate);if(now-previous<15)return;
 const dt=Math.min((now-previous)/1000,.05);previous=now;
 let active=quiet;
 for(const id of ids){const p=players[id],signal=p.channel&&!p.audio.paused?p.channel.measure():quiet;if(visible.has(p.row))p.cover(dt,signal);if(id===mode)active=signal}
 if(visible.has(stage)||expanded())lab.frame(dt,active.level,active.bands[0],active.bands)
}
sync();requestAnimationFrame(animate);



// Parallax belongs to the hero artwork, independently of the media layer.
const heroOrbits = document.querySelector('.hero-orbits');
const heroSection = heroOrbits.closest('.hero');
const orbitalMotion = matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
heroSection.addEventListener('pointermove', event => {
  if (!orbitalMotion.matches || event.pointerType === 'touch') return;
  const rect = heroSection.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - .5;
  const y = (event.clientY - rect.top) / rect.height - .5;
  heroOrbits.style.setProperty('--orbit-x', x * 20 + 'px');
  heroOrbits.style.setProperty('--orbit-y', y * 14 + 'px');
});
heroSection.addEventListener('pointerleave', () => {
  heroOrbits.style.removeProperty('--orbit-x');
  heroOrbits.style.removeProperty('--orbit-y');
});

const reducedPosterMotion = matchMedia('(prefers-reduced-motion: reduce)');
for (const figure of document.querySelectorAll('.feature-poster')) {
  const video = figure.querySelector('video');
  const control = figure.querySelector('button');
  const title = video.src.split('/').pop().split('.')[0];
  let visible = false;
  let enabled = !reducedPosterMotion.matches;
  function label() {
    const action = video.paused ? 'Play' : 'Pause';
    control.textContent = action + ' motion';
    control.setAttribute('aria-label', action + ' ' + title + ' motion');
  }
  function update() {
    if (visible && enabled && !document.hidden) video.play().catch(label);
    else video.pause();
  }
  video.addEventListener('play', label);
  video.addEventListener('pause', label);
  control.onclick = () => { enabled = video.paused; update(); };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(figure);
  reducedPosterMotion.addEventListener('change', () => {
    enabled = !reducedPosterMotion.matches;
    update();
  });
  document.addEventListener('visibilitychange', update);
}


// Keep the first scene exactly below the navigation, including when its links wrap.
const masthead=document.querySelector('header');
new ResizeObserver(()=>document.documentElement.style.setProperty('--masthead-height',masthead.offsetHeight+'px')).observe(masthead);

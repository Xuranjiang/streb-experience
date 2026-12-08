import {makeFragments, makeLines, impactPalette} from './lines.js';

export function createLab(canvas, getMode, focus) {
  const ctx = canvas.getContext('2d', {alpha: true});
  const fields = {impact: makeFragments(), tension: makeLines()};
  const field = () => fields[getMode()];
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = getComputedStyle(canvas);
  const trailColors = {
    impact: palette.getPropertyValue('--acid').trim(),
    tension: palette.getPropertyValue('--purple').trim()
  };
  let w = 0, h = 0, time = 0, visible = false;
  let pointer = null, hover = null, charge = 0, band = null, lastGain = -1;
  let origin = null, releaseTimer = 0, downAt = 0;
  const handId=Symbol('hand');
  let handPoint=null;
  const trail = [];
  let pathRemainder = 0;
  const rings = [];

  function gestureColor() {
    return getMode()==='impact' && band!==null ? impactPalette[band].face : trailColors[getMode()];
  }

  function particle(x, y, heading, speed) {
    const impact = getMode() === 'impact';
    trail.push({
      x, y, color: gestureColor(), angle: heading + (Math.random()-.5)*1.2,
      vx: Math.cos(heading)*speed, vy: Math.sin(heading)*speed,
      size: impact ? 2+Math.random()*4 : .75+Math.random()*1.6,
      age: 0, life: (impact ? .95 : 1.35)*(.75+Math.random()*.5)
    });
  }

  function paintLight(point,radius,opacity) {
    const color=gestureColor();
    const light=ctx.createRadialGradient(point.x,point.y,0,point.x,point.y,radius);
    light.addColorStop(0,color+'48');
    light.addColorStop(.4,color+'22');
    light.addColorStop(1,color+'00');
    ctx.save();
    ctx.globalAlpha=opacity;
    ctx.fillStyle=light;
    ctx.fillRect(point.x-radius,point.y-radius,radius*2,radius*2);
    ctx.restore();
  }

  function ripple(point, onRelease) {
    rings.push({x:point.x,y:point.y,age:0,onRelease,color:gestureColor()});
    if (rings.length>12) rings.shift();
  }

  function drawRipples(dt) {
    ctx.save();
    for(let i=rings.length-1;i>=0;i--) {
      const ring=rings[i];
      ring.age+=dt;
      const t=ring.age/(ring.onRelease?1.1:.85);
      if(t>=1){rings.splice(i,1);continue;}
      const reach=Math.min(150,Math.min(w,h)*.27)*(ring.onRelease?1:.73)*(media.matches?.45:1);
      const radius=3+reach*(1-(1-t)**1.6);
      // A bright crest and a darker trough travel together like a surface wave.
      for(let crest=0;crest<2;crest++) {
        const r=radius-crest*11;
        if(r<=2)continue;
        ctx.globalAlpha=(1-t)**1.45*(crest?.32:.68);
        ctx.strokeStyle=ring.color;
        ctx.lineWidth=1.8-crest*.6;
        ctx.beginPath();ctx.arc(ring.x,ring.y,r,0,Math.PI*2);ctx.stroke();
        ctx.strokeStyle='rgba(4,7,12,.6)';
        ctx.lineWidth=2.4;
        ctx.beginPath();ctx.arc(ring.x,ring.y,r-2,0,Math.PI*2);ctx.stroke();
      }
    }
    ctx.restore();
  }

  function leaveTrail(from, to) {
    const dx = to.x-from.x, dy = to.y-from.y;
    const length = Math.hypot(dx, dy);
    if (!length) return;
    const impact = getMode() === 'impact';
    const step = (impact ? 7 : 3.5) * (media.matches ? 2.5 : 1);
    const heading = Math.atan2(dy, dx);
    for (let d = step-pathRemainder; d <= length; d += step) {
      const scatter = (Math.random()-.5) * (impact ? 12 : 16);
      particle(from.x + (dx*d - dy*scatter)/length, from.y + (dy*d + dx*scatter)/length,
        heading + (Math.random()-.5)*2.2, 4+Math.random()*10);
    }
    pathRemainder = (pathRemainder + length) % step;
    if (trail.length > 1200) trail.splice(0,trail.length-1200);
  }

  function drawTrail(dt) {
    const mode = getMode();
    ctx.save();
    for (let i = trail.length-1; i >= 0; i--) {
      const p = trail[i];
      p.age += dt;
      if (p.age >= p.life) { trail.splice(i, 1); continue; }
      const fade = 1-p.age/p.life;
      p.x += p.vx*dt; p.y += p.vy*dt;
      const size = p.size*(.45+.55*fade);
      ctx.globalAlpha = .92*fade;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (mode === 'impact') {
        const x = Math.cos(p.angle)*size, y = Math.sin(p.angle)*size;
        ctx.moveTo(p.x+1.7*x,p.y+1.7*y);
        ctx.lineTo(p.x-x-.42*y,p.y-y+.42*x);
        ctx.lineTo(p.x-.64*x+.3*y,p.y-.64*y-.3*x);
        ctx.closePath();
      } else {
        ctx.arc(p.x,p.y,size,0,Math.PI*2);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  function reset() {
    handPoint=null;
    const id = pointer?.id;
    pointer = hover = origin = band = null;
    trail.length = rings.length = 0;
    pathRemainder = 0;
    charge = time = 0;
    lastGain = -1;
    clearTimeout(releaseTimer);
    focus(null);
    fields.impact.reset();
    fields.tension.reset();
    if (typeof id === 'number' && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  new ResizeObserver(() => {
    w = canvas.clientWidth; h = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas);

  function press(p, id, keyBand = null) {
    if (pointer) return;
    clearTimeout(releaseTimer);
    downAt = performance.now();
    pointer = {...p, id}; hover = origin = p; charge = 0;
    pathRemainder = 0;
    band = field().grab(p, keyBand);
    ripple(p,false);
    lastGain = .65;
    focus(band, lastGain);
  }
  function release(nextHover=null, waveAt=null) {
    if (!pointer) return;
    if(waveAt) ripple(waveAt,true);
    field().release(pointer, charge, typeof pointer.id === 'string');
    // Give a quick tap an audible attack before the existing EQ release ramp.
    const tail = band === null ? 0 : Math.max(0, 110 - (performance.now() - downAt));
    releaseTimer = setTimeout(() => focus(null), tail);
    const id=pointer.id;
    pointer = origin = band = null; hover=nextHover;
    if(typeof id==='number' && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    charge = 0;
  }
  const position = e => {
    const r = canvas.getBoundingClientRect();
    return {x: e.clientX - r.left, y: e.clientY - r.top};
  };
  canvas.onpointerdown = e => {
    if (pointer || e.button !== 0) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    press(position(e), e.pointerId);
  };
  canvas.onpointermove = e => {
    if (pointer && pointer.id !== e.pointerId) return;
    if(!pointer) { hover=e.pointerType==='touch'?null:position(e); return; }
    if(e.pointerType==='mouse' && !(e.buttons & 1)) { release(position(e)); return; }
    const rect=canvas.getBoundingClientRect();
    const samples=e.getCoalescedEvents?.() || [];
    const advance=sample=>{
      const next={x:sample.clientX-rect.left,y:sample.clientY-rect.top};
      leaveTrail(pointer,next);
      Object.assign(pointer,next); hover=next;
    };
    for(const sample of samples) advance(sample);
    advance(e);
  };
  canvas.onpointerleave = () => {if (!pointer) hover = null;};
  canvas.onpointerup = e => {
    if(pointer?.id!==e.pointerId)return;
    const p=position(e);
    release(e.pointerType!=='touch' && p.x>=0 && p.x<w && p.y>=0 && p.y<h?p:null,p);
  };
  canvas.onpointercancel = canvas.onlostpointercapture = e => {if(pointer?.id===e.pointerId)release();};
  window.addEventListener('blur',()=>{if(pointer)release();hover=null;});
  canvas.onkeydown = e => {
    const key = e.key;
    if (e.code !== 'Space' && !/^[1-3]$/.test(key)) return;
    e.preventDefault();
    if (e.repeat || pointer) return;
    const group = e.code === 'Space' ? null : Number(key)-1;
    press(field().keyPoint(group ?? 1) ?? {x:w/2,y:h/2}, key, group);
  };
  canvas.onkeyup = e => {if (pointer?.id === e.key) {e.preventDefault(); release();}};
  canvas.onblur = () => {if (typeof pointer?.id === 'string') reset();};

  function frame(dt, level, bass, bands) {
    if (!visible || !w || !h) return;
    if (!media.matches) time += dt;
    if (pointer) {
      charge = Math.min(1, charge + dt * (getMode() === 'impact' ? .75 : .5));
      const amount = Math.min(1,.65 + charge*.23 + Math.hypot(pointer.x-origin.x,pointer.y-origin.y)/Math.max(w,h));
      if (band !== null && Math.abs(amount-lastGain) > .008) {focus(band,amount); lastGain=amount;}
    }
    ctx.clearRect(0,0,w,h);
    field().draw(ctx,{w,h,dt,time,level,bands,pointer,hover,charge,reduced:media.matches});
    if(hover) paintLight(hover,Math.max(55,Math.min(105,w*.13)),.72);
    if(rings.length) drawRipples(dt);
    if (trail.length) drawTrail(dt);
    if(handPoint) {
      ctx.save(); ctx.strokeStyle='#ffffff'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.arc(handPoint.x,handPoint.y,pointer?.id===handId?4:8,0,Math.PI*2); ctx.stroke(); ctx.restore();
    }
  }
  function hand(normalized,closed) {
    if(pointer && pointer.id!==handId){handPoint=null;return;}
    if(!normalized || !visible || !w || !h) {
      if(pointer?.id===handId)release();
      if(hover===handPoint)hover=null;
      handPoint=null; return;
    }
    const p={x:Math.max(0,Math.min(1,normalized.x))*w,y:Math.max(0,Math.min(1,normalized.y))*h};
    handPoint=p; hover=p;
    if(!closed){if(pointer)release(p,p);return;}
    if(!pointer){press(p,handId);return;}
    leaveTrail(pointer,p);
    Object.assign(pointer,p);
  }
  return {frame,reset,hand};
}

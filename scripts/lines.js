const TAU = Math.PI * 2;
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
const seed = n => {const x=Math.sin(n*91.327+7.3)*43758.5453; return x-Math.floor(x);};
const polarDistance = (a,b) => Math.min(Math.abs(a-b),1-Math.abs(a-b));

// Low, mid and high use the same palette for faces, selection and drag trails.
export const impactPalette = [
  {face:'#c1ff35', fold:'#63891c', highlight:'#d8ff77'},
  {face:'#f5f5ee', fold:'#cdd1c8', highlight:'#ffffff'},
  {face:'#83898c', fold:'#555c60', highlight:'#a4abad'}
];

export function makeFragments() {
  // Each lobe follows a fault radiating from a common point of contact.
  const lobes = [
    {angle:-.46,reach:1}, {angle:2.77,reach:.85}, {angle:-2.26,reach:.53},
    {angle:.76,reach:.64}, {angle:1.72,reach:.34}
  ];
  let cluster=new Map();
  let pieces=[], held=null, shocks=[];
  let onset=0, lastLevel=0, bounds=null, reduced=false;

  function build(){
    pieces=Array.from({length:145},(_,i)=>{
      const layer=seed(i+65), lobe=Math.floor(seed(i+122)*lobes.length);
      const band=i%3;
      const radius=Math.pow(seed(i+443),1.65), spread=(seed(i+278)-.5)*(.24+.65*(1-radius));
      const length=(.02+.083*layer**2)*(1-.44*radius)*[1.25,.93,.65][band];
      const width=length*(.10+seed(i+28)*.23);
      return {band,layer,lobe,radius,spread,length,width,phase:seed(i)*TAU,
        bevel:.23+seed(i+388)*.4, points:new Float32Array(12),
        dx:0,dy:0,vx:0,vy:0,spin:0,rotation:0,x:0,y:0,angle:0};
    }).sort((a,b)=>a.layer-b.layer);
  }
  function nearest(p,band=null){
    let best=null,distance=band===null?30:Infinity;
    for(const s of pieces){
      if(band!==null&&band!==s.band)continue;
      const pts=s.points;let inside=false,min=Infinity;
      for(let i=0,j=10;i<12;j=i,i+=2){
        const x=pts[j],y=pts[j+1],dx=pts[i]-x,dy=pts[i+1]-y;
        if((y>p.y)!==(pts[i+1]>p.y)&&p.x<x+dx*(p.y-y)/dy)inside=!inside;
        const t=clamp(((p.x-x)*dx+(p.y-y)*dy)/(dx*dx+dy*dy||1),0,1);
        min=Math.min(min,Math.hypot(p.x-x-t*dx,p.y-y-t*dy));
      }
      const d=inside?0:min;
      if(d<=distance){distance=d;best=s;}
    }return best;
  }
  function shock(p,power){
    if(!bounds||!held)return;
    const scale=Math.min(bounds.w,bounds.h);
    shocks.push({x:p.x,y:p.y,r:1,power,age:0,members:[...cluster.keys()]});if(shocks.length>8)shocks.shift();
    for(const s of cluster.keys()){
      const dx=s.x-p.x,dy=s.y-p.y,d=Math.hypot(dx,dy)||1;
      const impulse=scale*power*(reduced?.28:1)*Math.exp(-d/(scale*.29));
      s.vx+=dx/d*impulse;s.vy+=dy/d*impulse;s.spin+=impulse/scale*(s.spread>=0?3:-3);
    }
  }
  function draw(ctx,state){
    const {w,h,time,dt,bands,level,pointer,hover,charge}=state;
    bounds={w,h};reduced=state.reduced;
    if(!pieces.length)build();
    const scale=Math.min(w,h*1.48),motion=reduced?.12:1;
    const hit=held||(hover&&nearest(hover));
    onset=Math.max(onset*Math.exp(-dt*7),clamp((level-lastLevel)*3.5,0,1));lastLevel=level;
    const breath=Math.sin(time*.85+.3*Math.sin(time*.37));
    const reach=Math.min(w*.46,h*.95),cx=w*.47,cy=h*.53;
    for(const s of pieces){
      const l=lobes[s.lobe],b=bands[s.band];
      const a=l.angle+s.spread+.075*Math.sin(time*.42+s.lobe)+.18*s.radius*Math.sin(time*.36+s.lobe);
      const r=reach*l.reach*(.043+s.radius)*(.92+.075*breath+motion*(.16*b+.29*onset));
      const bx=cx+Math.cos(a)*r,by=cy+Math.sin(a)*r*.83;
      let tx=0,ty=0,attraction=0;
      const member=cluster.get(s),color=impactPalette[s.band];
      if(pointer && member){
        attraction=member.weight;
        const spread=1-charge*.46;
        tx=(pointer.x+member.x*spread-bx)*member.weight;
        ty=(pointer.y+member.y*spread-by)*member.weight;
      }else if(!pointer && hover && hit?.band===s.band){
        const d=Math.hypot(bx-hover.x,by-hover.y);
        attraction=Math.exp(-d*d/(scale*scale*.012));
        tx=(hover.x-bx)*.28*attraction;ty=(hover.y-by)*.28*attraction;
      }
      s.vx+=((tx-s.dx)*65-9*s.vx)*dt;s.vy+=((ty-s.dy)*65-9*s.vy)*dt;
      s.dx+=s.vx*dt;s.dy+=s.vy*dt;s.x=bx+s.dx;s.y=by+s.dy;
      s.rotation+=s.spin*dt;s.spin*=Math.exp(-dt*5);
      const base=a+s.rotation+.06*Math.sin(time*.72+s.lobe);
      const angleTo=hover?Math.atan2(hover.y-s.y,hover.x-s.x):base;
      s.angle=base+Math.atan2(Math.sin(angleTo-base),Math.cos(angleTo-base))*attraction*.48;
      const co=Math.cos(s.angle),si=Math.sin(s.angle),L=scale*s.length*(1+b*.13),W=scale*s.width;
      const pts=s.points, cut=s.bevel;
      function vertex(i,x,y){pts[i]=s.x+co*x*L-si*y*W;pts[i+1]=s.y+si*x*L+co*y*W;}
      vertex(0,-.86,-.33);vertex(2,-.42,-1);vertex(4,.52,-cut);vertex(6,1.18,.1);vertex(8,.22,.77);vertex(10,-.66,cut);
      const dim=held&&!member?.84:1;
      ctx.globalAlpha=(.53+.43*s.layer)*dim;
      if(pointer&&member&&Math.hypot(s.vx,s.vy)>90&&!reduced){
        ctx.strokeStyle=color.face;ctx.lineWidth=Math.max(1,W*.25);
        ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.lineTo(s.x-s.vx*.065,s.y-s.vy*.065);ctx.stroke();
      }
      ctx.fillStyle=s===hit||attraction>.72?color.highlight:color.face;
      ctx.beginPath();ctx.moveTo(pts[0],pts[1]);for(let j=2;j<12;j+=2)ctx.lineTo(pts[j],pts[j+1]);ctx.closePath();ctx.fill();
      // A folded lower face makes the reading of depth survive in silhouette.
      ctx.fillStyle=color.fold;
      ctx.beginPath();ctx.moveTo(pts[0],pts[1]);ctx.lineTo(pts[6],pts[7]);ctx.lineTo(pts[8],pts[9]);ctx.lineTo(pts[10],pts[11]);ctx.closePath();ctx.fill();
    }
    // Contact impulses among the large plates travel through the denser core.
    for(let i=pieces.length-27;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++){
      const a=pieces[i],b=pieces[j];
      if(a.band!==b.band)continue;
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
      const overlap=(a.width+b.width)*scale*.43-d;
      if(overlap>0){const force=overlap*dt*44/d;a.vx-=dx*force;a.vy-=dy*force;b.vx+=dx*force;b.vy+=dy*force;}
    }
    for(const wave of shocks){
      const prior=wave.r;wave.age+=dt;wave.r+=dt*scale*(.62+.23*wave.power)*motion;
      for(const s of wave.members){
        const dx=s.x-wave.x,dy=s.y-wave.y,d=Math.hypot(dx,dy)||1;
        if(d>prior&&d<=wave.r){const v=wave.power*scale*.23*Math.exp(-wave.age*3)*motion;s.vx+=v*dx/d;s.vy+=v*dy/d;}
      }
      ctx.globalAlpha=Math.exp(-5*wave.age)*.85;ctx.strokeStyle='#e3e8dc';ctx.lineWidth=1.7;
      ctx.beginPath();ctx.arc(wave.x,wave.y,wave.r,0,TAU);ctx.stroke();
    }
    shocks=shocks.filter(wave=>wave.age<1);ctx.globalAlpha=1;ctx.lineWidth=1;
  }
  return {draw,
    grab(p,band){
      held=nearest(p,band);
      cluster.clear();
      if(!held)return null;
      // Keep one band for the whole gesture. Sparse edges recruit their nearest same-band neighbors.
      const radius=clamp(Math.min(bounds.w,bounds.h)*.18,52,145);
      const neighbors=pieces.filter(s=>s!==held && s.band===held.band)
        .map(s=>({s,d:Math.hypot(s.x-p.x,s.y-p.y)}))
        .sort((a,b)=>a.d-b.d).slice(0,23)
        .filter((n,i)=>i<13 || n.d<radius);
      cluster.set(held,{x:held.x-p.x,y:held.y-p.y,weight:1});
      for(const {s,d} of neighbors){
        cluster.set(s,{x:s.x-p.x,y:s.y-p.y,weight:1-.14*Math.min(1,d/radius)});
      }
      shock(p,1.2);
      return held.band;
    },
    release(p,charge,keyboard){if(keyboard)shock(p,1+charge*2.6);held=null;cluster.clear();},
    keyPoint(b){const s=pieces.find(s=>s.band===b&&s.layer>.6);return s&&{x:s.x,y:s.y};},
    reset(){pieces=[];held=null;cluster.clear();shocks=[];onset=lastLevel=0;}
  };
}

export function makeLines(){
  const samples=120, count=21, stride=5;
  const strands=Array.from({length:count},(_,i)=>({
    band:Math.floor(i/7), lane:(i%7-3)/3,
    base:new Float32Array(samples*3), xy:new Float32Array(samples*2)
  }));
  // Short curved sections are painted back to front, so the same ribbon can
  // pass both behind and in front of its neighbors within a single orbit.
  const spans=[];
  for(const line of strands)for(let i=0;i<samples;i+=stride)spans.push({line,i,z:0});
  const colors=[
    ['#6330b5','#6931bd','#7134c5','#7939cc','#8040d2'],
    ['#be78ed','#c780ef','#cd87f1','#d38df3','#d892f4'],
    ['#e9e9ef','#eeeef3','#f3f3f7','#f9f9fb','#ffffff']
  ];
  const spineWidth=[5.4,3.1,1.8], strandWidth=[1.95,1.35,.95];
  let held=null, hoverHit=null, spring=null, pulses=[], ready=false;
  function nearest(p,band=null){
    if(!ready||!p)return null;
    let best=band===null?24*24:Infinity,hit=null;
    for(const line of strands){
      if(band!==null&&line.band!==band)continue;
      const a=line.xy;
      for(let i=0;i<samples;i++){
        const j=(i+1)%samples,dx=a[2*j]-a[2*i],dy=a[2*j+1]-a[2*i+1];
        const u=clamp(((p.x-a[2*i])*dx+(p.y-a[2*i+1])*dy)/(dx*dx+dy*dy||1),0,1);
        const x=a[2*i]+dx*u,y=a[2*i+1]+dy*u,d=(x-p.x)**2+(y-p.y)**2;
        if(d<best){best=d;hit={line,i:(i+Math.round(u))%samples};}
      }
    }return hit;
  }
  function ripple(hit,force){
    if(!hit)return;
    pulses.push({line:hit.line,phase:hit.i/samples,force,age:0});
    if(pulses.length>4)pulses.shift();
  }
  function draw(ctx,{w,h,time,dt,bands,pointer,hover,charge,reduced}){
    const spin=.24*Math.sin(time*.12)+time*.074;
    const turn=Math.cos(spin),side=Math.sin(spin),tilt=.48+.21*Math.sin(time*.17);
    const ct=Math.cos(tilt),st=Math.sin(tilt);
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
    for(const line of strands){
      const g=line.band,b=bands[g],lane=line.lane,a=line.base;
      const phase=.23*Math.sin(time*.19);
      for(let i=0;i<samples;i++){
        const t=TAU*i/samples;
        const weave=2*t+g*TAU/3+.32*Math.sin(time*.24);
        const twist=3*t+phase+.18*Math.sin(time*.22+t)+.12*Math.sin(weave);
        const r=1.25+(.48+.09*b)*Math.cos(twist)+.14*Math.cos(weave)+lane*.056;
        const x=r*Math.cos(2*t)+lane*.17*Math.cos(t+phase);
        const y=r*Math.sin(2*t)*.79+lane*.12*Math.sin(twist);
        const z=(.59+.13*b)*Math.sin(twist)+.16*Math.sin(weave)+lane*.13*Math.cos(2*t+phase);
        const rx=x*turn+z*side,rz=z*turn-x*side;
        const projection=3.8/(4.4-(y*st+rz*ct)*.49);
        a[3*i]=(rx+.23*y)*projection*.90;
        a[3*i+1]=(y*ct-rz*st-.14*rx)*projection*.79;
        a[3*i+2]=y*st+rz*ct;
        xmin=Math.min(xmin,a[3*i]);xmax=Math.max(xmax,a[3*i]);ymin=Math.min(ymin,a[3*i+1]);ymax=Math.max(ymax,a[3*i+1]);
      }
    }
    const breath=1+.016*Math.sin(time*.56)+.018*bands[0];
    const sx=.8*w*breath/(xmax-xmin),sy=Math.min(sx,h*.74*breath/(ymax-ymin));
    const ox=w*.5-(xmin+xmax)*sx*.5,oy=h*.49-(ymin+ymax)*sy*.5;
    hoverHit=held||nearest(hover);
    const anchor=held||spring?.hit;
    let ax=0,ay=0,oxPull=0,oyPull=0;
    if(anchor){
      ax=ox+anchor.line.base[anchor.i*3]*sx;ay=oy+anchor.line.base[anchor.i*3+1]*sy;
      if(held&&pointer){
        oxPull=pointer.x-ax;oyPull=pointer.y-ay;
        spring={hit:held,x:oxPull,y:oyPull,vx:0,vy:0};
      }else if(spring){
        const decay=Math.exp(-dt*(reduced?12:4.6)),angle=dt*(reduced?0:10);
        const c=Math.cos(angle),s=Math.sin(angle);
        for(const [pos,vel] of [['x','vx'],['y','vy']]){
          const old=spring[pos];spring[pos]=decay*(old*c+spring[vel]*s);spring[vel]=decay*(spring[vel]*c-old*s);
        }
        oxPull=spring.x;oyPull=spring.y;
        if(Math.hypot(spring.x,spring.y,spring.vx,spring.vy)<.15)spring=null;
      }
    }
    const radius=Math.min(w,h)*.24;
    for(const line of strands){
      const a=line.base,xy=line.xy;
      for(let i=0;i<samples;i++){
        const x=ox+sx*a[3*i],y=oy+sy*a[3*i+1],t=i/samples;
        let dx=0,dy=0;
        if(anchor && line.band===anchor.line.band){
          const along=polarDistance(t,anchor.i/samples);
          const local=Math.exp(-((x-ax)**2+(y-ay)**2)/(radius*radius));
          const weight=line===anchor.line?Math.exp(-along*along/.008):
            local*.78;
          dx+=oxPull*weight;dy+=oyPull*weight;
          if(held&&line!==held.line){dx+=(ax-x)*local*charge*.31;dy+=(ay-y)*local*charge*.31;}
        }else if(!anchor&&!pointer&&hover&&hoverHit?.line.band===line.band){
          const local=Math.exp(-((x-hover.x)**2+(y-hover.y)**2)/(radius*radius*.19));
          dx+=(hover.x-x)*local*.23;dy+=(hover.y-y)*local*.23;
        }
        for(const pulse of pulses){
          if(pulse.line.band!==line.band)continue;
          const d=polarDistance(t,pulse.phase),front=d-pulse.age*.43;
          const envelope=Math.exp(-front*front/.0014-3.6*pulse.age);
          const amp=Math.min(h,w)*.05*pulse.force*envelope*Math.cos(front*58)*(reduced?.2:1);
          dx+=amp*Math.cos(TAU*t);dy+=amp*Math.sin(TAU*t+.8);
        }
        // Pin the material point even while a pulse crosses it.
        xy[2*i]=held?.line===line&&held.i===i&&pointer?pointer.x:x+dx;
        xy[2*i+1]=held?.line===line&&held.i===i&&pointer?pointer.y:y+dy;
      }
    }
    for(const span of spans)span.z=span.line.base[3*((span.i+2)%samples)+2];
    spans.sort((a,b)=>a.z-b.z);
    ctx.lineCap='round';ctx.lineJoin='round';
    for(const span of spans){
      const {line,i,z}=span,a=line.xy,depth=clamp((z+1.35)/2.7,0,1);
      const selected=held?.line.band===line.band,hot=hoverHit?.line===line && (held || (hover && Math.hypot(a[2*i]-hover.x,a[2*i+1]-hover.y)<48));
      const widths=line.lane===0?spineWidth:strandWidth;
      ctx.strokeStyle=colors[line.band][hot?4:Math.min(4,Math.floor(depth*5))];
      ctx.globalAlpha=(held&&!selected?.42:1)*(.82+.18*depth);
      ctx.lineWidth=widths[line.band]*(.88+.24*depth)*(hot?1.3:1)*(selected?1+.21*charge:1);
      ctx.beginPath();ctx.moveTo(a[2*i],a[2*i+1]);
      for(let j=1;j<=stride;j++){const k=2*((i+j)%samples);ctx.lineTo(a[k],a[k+1]);}ctx.stroke();
    }
    for(const pulse of pulses)pulse.age+=dt;
    pulses=pulses.filter(p=>p.age<1.17);ready=true;ctx.globalAlpha=1;ctx.lineWidth=1;
  }
  return {draw,
    grab(p,band){held=nearest(p,band);spring=null;ripple(held,.66);return held?.line.band??null;},
    release(p,charge,keyboard){if(keyboard)ripple(held,.7+charge*1.4);held=null;},
    keyPoint(b){const line=strands[b*7+3],i=18+22*b;return ready?{x:line.xy[i*2],y:line.xy[i*2+1]}:null;},
    reset(){held=hoverHit=spring=null;pulses=[];ready=false;}
  };
}

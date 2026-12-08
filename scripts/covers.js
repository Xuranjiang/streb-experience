export function makeCover(canvas,id){
 const ctx=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let w=0,h=0,t=0,visible=false;
 new ResizeObserver(()=>{w=canvas.clientWidth;h=canvas.clientHeight;const d=Math.min(2,devicePixelRatio);canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0)}).observe(canvas);
 new IntersectionObserver(([e])=>visible=e.isIntersecting).observe(canvas);
 return (dt,data)=>{
 if(!visible||!w)return;
 if(!reduced.matches)t+=dt*(data.wave?1:.23);
 ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w*.58,h*.55);ctx.scale(w/540,h/300);
 const [bass,body,high]=data.bands;
 if(id==='impact'){
  for(let i=0;i<66;i++){
   const a=i*2.39996+Math.sin(t*.31)*.13,r=22+((i*37)%131)*(1+bass*.75),len=24+(i*23)%110+high*68;
   ctx.save();ctx.rotate(a);ctx.translate(r,0);ctx.rotate(Math.sin(i)*.29);ctx.fillStyle=i%5===0?'#f6f5ef':'#161616';ctx.beginPath();ctx.moveTo(-15,-2);ctx.lineTo(len,-5-(i%7));ctx.lineTo(len*.78,2+i%5);ctx.fill();ctx.restore();
  }
 }else{
  for(let i=0;i<47;i++){ctx.beginPath();ctx.strokeStyle=i%7?'#221d2b':'#fff';ctx.lineWidth=i%7?1.1:2;
   for(let n=0;n<=100;n++){const a=n*Math.PI*2/100,p=i*.066;
    const x=175*Math.sin(a+p*.47)+51*Math.sin(2*a+t*.36+p),y=(70+body*35)*Math.sin(2*a+p+t*.31)+30*Math.cos(a-p);
    n?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}
  ctx.fillStyle='#fff';for(let j=0;j<35;j++){ctx.fillRect(216*Math.sin(j*6.7+t*.13),130*Math.cos(j*1.2+t*.24),1+high*3,1+high*3)}
 }ctx.restore()
 };
}

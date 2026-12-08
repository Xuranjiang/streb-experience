// Pinch distance is relative to palm width, so moving closer to the camera
// does not change the basic grip. Separate thresholds prevent grip chatter.
export function measureHand(points, aspect, wasClosed) {
  const distance=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
  const ratio=distance(points[4],points[8])/Math.max(.001,distance(points[5],points[17]));
  return {x:1-points[8].x,y:points[8].y,closed:ratio<(wasClosed?.49:.32)};
}

export function enableHands(lab) {
  const button=document.querySelector('#hand-toggle');
  const status=document.querySelector('#hand-status');
  const video=document.createElement('video');
  video.muted=true;
  video.playsInline=true;
  video.className='hand-camera';
  video.setAttribute('aria-hidden','true');
  document.querySelector('#instrument').append(video);
  let session=null;
  function tell(message) {
    if(status.textContent!==message) status.textContent=message;
  }
  function stop(message='') {
    if(!session)return;
    const {raf,stream,model}=session;
    session=null;
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach(track=>track.stop());
    video.pause();
    video.srcObject=null;
    model?.close();
    lab.hand(null,false);
    button.setAttribute('aria-pressed','false');
    button.textContent='Hand control';
    tell(message);
  }
  async function start() {
    const run={raf:0};
    session=run;
    button.setAttribute('aria-pressed','true');
    button.textContent='Turn camera off';
    tell('Allow camera access to use hand control.');
    try {
      if(!navigator.mediaDevices?.getUserMedia) throw Error('unsupported');
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
      if(session!==run){stream.getTracks().forEach(t=>t.stop());return;}
      run.stream=stream;
      stream.getVideoTracks()[0].onended=()=>{if(session===run)stop('Camera disconnected.');};
      video.srcObject=stream;
      await video.play();
      if(session!==run)return;
      tell('Loading hand tracking…');
      const {FilesetResolver,HandLandmarker}=await import('../assets/mediapipe/vision_bundle.mjs');
      const files=await FilesetResolver.forVisionTasks(new URL('../assets/mediapipe/wasm',import.meta.url).href);
      if(session!==run)return;
      const model=await HandLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:new URL('../assets/mediapipe/hand_landmarker.task',import.meta.url).href},
        numHands:1,runningMode:'VIDEO'
      });
      if(session!==run){model.close();return;}
      run.model=model;
      let lastFrame=-1,lastTime=-100,closed=false,armed=false,point=null;
      function tick(now) {
        if(session!==run)return;
        if(video.readyState>=2 && video.currentTime!==lastFrame && now-lastTime>=45) {
          lastTime=now; lastFrame=video.currentTime;
          let landmarks;
          try { landmarks=model.detectForVideo(video,now).landmarks[0]; }
          catch {stop('Hand tracking stopped. Select Hand control to retry.');return;}
          if(landmarks) {
            const hand=measureHand(landmarks,video.videoWidth/video.videoHeight,closed);
            closed=hand.closed;
            if(!closed)armed=true;
            if(!point)point={x:hand.x,y:hand.y};
            else {point.x+=(hand.x-point.x)*.65;point.y+=(hand.y-point.y)*.65;}
            lab.hand(point,armed&&closed);
            tell(closed&&armed?'Open your pinch to release.':'Point to aim. Pinch thumb and index finger to drag.');
          } else {
            lab.hand(null,false); point=null; armed=closed=false;
            tell('Show one open hand to the camera.');
          }
        }
        run.raf=requestAnimationFrame(tick);
      }
      run.raf=requestAnimationFrame(tick);
    } catch(error) {
      if(session!==run)return;
      stop(error.name==='NotAllowedError'?'Camera access was denied. Allow camera access in your browser to try again.':
        error.name==='NotFoundError'?'No camera found. Connect a camera and try again.':
        'Camera or hand tracking unavailable. Try opening the local preview in Safari or Chrome.');
    }
  }
  button.onclick=()=>session?stop():start();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',()=>stop());
}

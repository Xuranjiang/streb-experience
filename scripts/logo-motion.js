class LogoMotion extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const root = this.attachShadow({ mode: 'open' });
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.poster = new URL('../assets/logo-motion/orbit-impact-cover.jpg', import.meta.url);
    video.src = new URL('../assets/logo-motion/orbit-impact.mp4', import.meta.url);
    video.setAttribute('aria-label', 'STREB logo motion with Orbit Impact soundtrack');
    const style = document.createElement('style');
    style.textContent = ':host { display: block; } video { display: block; width: 100%; aspect-ratio: 16/9; background: #1f252a; }';
    root.append(style, video);
    if (this.hasAttribute('compact-controls')) installControls(this, video, style);
  }
}

function installControls(host, video, style) {
  const bar = document.createElement('div');
  bar.className = 'controls';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Logo motion playback');
  style.textContent += `
    video { object-fit:contain; }
    .controls { display:flex; align-items:center; gap:clamp(2px,.65vw,10px); padding:0 4px;
      background:var(--paper); color:var(--ink); }
    button { display:grid; place-items:center; flex:0 0 40px; height:44px; border:0;
      background:transparent; color:inherit; cursor:pointer; }
    svg { width:19px; height:19px; fill:none; stroke:currentColor; stroke-width:1.65;
      stroke-linecap:round; stroke-linejoin:round; }
    input { flex:1; min-width:24px; height:20px; accent-color:var(--ink); cursor:pointer; }
    :focus-visible { outline:2px solid var(--purple); outline-offset:-2px; }
    button:hover { color:var(--purple); }
    :host(.expanded) { position:fixed; inset:0; z-index:100; width:100vw!important; height:100dvh; }
    :host(:fullscreen), :host(.expanded) { display:flex; flex-direction:column; justify-content:center;
      background:var(--ink); }
    :host(:fullscreen) video, :host(.expanded) video { flex:1; min-height:0; height:0; }
  `;
  const icons = {
    Play:'M7 4l13 8-13 8z', Pause:'M8 5v14M16 5v14',
    Replay:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
    Mute:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
    Unmute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
    Fullscreen:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    'Exit fullscreen':'M9 3v6H3m12-6v6h6m0 6h-6v6M3 15h6v6'
  };
  function label(button, name) {
    button.setAttribute('aria-label', name);
    button.title = name;
    button.querySelector('path').setAttribute('d', icons[name]);
  }
  function button(name, action) {
    const el = document.createElement('button');
    el.type = 'button';
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>';
    label(el, name);
    el.onclick = action;
    bar.append(el);
    return el;
  }
  const play = () => video.play().catch(() => label(toggle, 'Play'));
  const toggle = button('Play', () => video.paused ? play() : video.pause());
  button('Replay', () => { video.currentTime = 0; play(); });
  const seek = document.createElement('input');
  seek.type = 'range';
  seek.min = 0;
  seek.step = '0.01';
  seek.value = 0;
  seek.disabled = true;
  seek.setAttribute('aria-label', 'Logo motion progress');
  bar.append(seek);
  seek.oninput = () => { video.currentTime = Number(seek.value); };
  function updateProgress() {
    if (!Number.isFinite(video.duration)) return;
    seek.disabled = false;
    seek.max = video.duration;
    seek.value = video.currentTime;
    seek.setAttribute('aria-valuetext', video.currentTime.toFixed(1)+' of '+video.duration.toFixed(1)+' seconds');
  }
  for (const event of ['loadedmetadata','durationchange','timeupdate','seeked','ended'])
    video.addEventListener(event, updateProgress);
  for (const event of ['play','pause','ended'])
    video.addEventListener(event, () => label(toggle, video.paused || video.ended ? 'Play' : 'Pause'));
  video.onclick = () => toggle.click();
  const sound = button('Mute', () => { video.muted = !video.muted; });
  video.onvolumechange = () => label(sound, video.muted ? 'Unmute' : 'Mute');
  function fallback(enabled) {
    host.classList.toggle('expanded', enabled);
    label(full, enabled ? 'Exit fullscreen' : 'Fullscreen');
    if (enabled) full.focus({preventScroll:true});
  }
  const full = button('Fullscreen', async () => {
    if (host.classList.contains('expanded')) return fallback(false);
    if (document.fullscreenElement === host) return document.exitFullscreen();
    try { await host.requestFullscreen(); }
    catch {
      if (video.webkitSupportsFullscreen && video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      else fallback(true);
    }
  });
  host.addEventListener('keydown', event => {
    if (event.key === 'Escape' && host.classList.contains('expanded')) fallback(false);
  });
  host.addEventListener('fullscreenchange', () => label(full, document.fullscreenElement === host ? 'Exit fullscreen' : 'Fullscreen'));
  video.controls = false;
  host.shadowRoot.append(bar);
}
customElements.define('logo-motion', LogoMotion);

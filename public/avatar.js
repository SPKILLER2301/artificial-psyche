// VISI has one animation loop per mount. Keep its next callback while paused,
// and render one frame per state/size change when reduced motion is requested.
export function frameClock(onError, host=window) {
  let next, pending, last=-Infinity, interval=0, visible=false, still=false, dirty=true;
  function schedule() {
    if (visible && next && pending===undefined && (!still || dirty)) {
      pending=host.requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    pending=undefined;
    if (!visible || !next) return;
    if (!still && now-last<interval-0.5) return schedule();
    last=now;
    dirty=false;
    const draw=next;
    next=undefined;
    try { draw(now); } catch { onError(); }
  }
  function pause() {
    if (pending!==undefined) host.cancelAnimationFrame(pending);
    pending=undefined;
  }
  return {
    request(fn) { next=fn; schedule(); return 1; },
    cancel() { pause(); next=undefined; },
    refresh() { dirty=true; schedule(); },
    configure(show,reduced,eco) {
      visible=show;
      still=reduced;
      interval=1000/(eco?15:30);
      if (!visible) pause();
      else { dirty=true; schedule(); }
    },
  };
}

const shapes={
  mist:{head:'big',body:'taper'},
  dew:{head:'drop',body:'slight'},
  pebble:{head:'loaf',body:'shrug'},
  moon:{head:'capsule',body:'column'},
};
const labels={idle:'Đang nghỉ',listen:'Đang lắng nghe',think:'Đang nghĩ',work:'Đang tra cứu',speak:'Đang trả lời'};

export function createAvatar() {
  const get=id=>document.getElementById(id);
  const stage=get('avatar-stage'), status=get('avatar-status');
  const mode=get('avatar-mode'), shape=get('avatar-shape');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const clock=frameClock(failed);
  let mounted, visi, canvas, gl, loading=false, unavailable=false, inView=false;
  let activity='idle', outward, timer;
  for (const select of [mode,shape]) {
    try {
      const saved=localStorage.getItem(select.id);
      if ([...select.options].some(o=>o.value===saved)) select.value=saved;
    } catch { /* Browser storage is optional. */ }
  }

  function visible() {
    return !unavailable && mode.value!=='off' && !document.hidden && !get('side').hidden && get('side').dataset?.tab==='feel' && inView;
  }
  function release() {
    mounted?.destroy();
    clock.cancel();
    canvas?.removeEventListener('webglcontextlost',failed);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    canvas?.remove();
    canvas=mounted=visi=gl=undefined;
  }
  function failed() {
    unavailable=true;
    release();
    status.textContent='Avatar không khả dụng';
    stage.hidden=true;
    get('avatar-help').hidden=false;
  }
  function updateLabel() {
    get('avatar-label').textContent=mode.selectedOptions[0].textContent;
    status.textContent=mode.value==='off'?'Đã tắt avatar':unavailable?'Avatar không khả dụng':labels[activity];
  }
  function apply(gesture=false) {
    updateLabel();
    if (!visi) return;
    try {
      visi[activity]();
      if (gesture && !reduced.matches && visible() && outward?.gesture && outward.gesture!=='none') {
        visi.accent(outward.gesture);
      }
      clock.refresh();
    } catch { failed(); }
  }
  function setFace() {
    visi.feel(outward?.pad ?? 'calm',{over:0.45,settleMotion:true});
  }
  async function sync() {
    const eco=mode.value==='eco';
    stage.hidden=mode.value==='off' || unavailable;
    shape.disabled=mode.value==='off';
    updateLabel();
    clock.configure(visible(),reduced.matches,eco);
    if (mode.value==='off') return release();
    if (!visible() || loading) return;
    if (mounted) {
      mounted.update({still:reduced.matches});
      return;
    }
    loading=true;
    try {
      const {createCore}=await import('./visi.js');
      if (!visible()) return;
      const {createVisi,mount}=createCore(clock.request,clock.cancel);
      canvas=document.createElement('canvas');
      canvas.setAttribute('aria-hidden','true');
      stage.append(canvas);
      canvas.addEventListener('webglcontextlost',failed);
      gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,powerPreference:'low-power'});
      if (!gl) return failed();
      visi=createVisi({...shapes[shape.value],restingMood:'calm',ballWhileWorking:false,
        followPointer:true,spikiness:0.25,colours:{tint:'#46a897'}});
      setFace();
      mounted=mount(canvas,visi,{still:reduced.matches});
      apply();
    } catch { failed(); }
    finally { loading=false; }
  }
  function select(event) {
    const select=event.target;
    try { localStorage.setItem(select.id,select.value); } catch { /* Private tab. */ }
    unavailable=false;
    get('avatar-help').hidden=true;
    if (select===shape) visi?.character(shapes[shape.value]);
    sync();
  }
  mode.onchange=shape.onchange=select;
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  new ResizeObserver(clock.refresh).observe(stage);
  new IntersectionObserver(entries=>{
    inView=entries.at(-1).isIntersecting;
    sync();
  }).observe(stage);
  sync();

  function act(name,delay=0,gesture=false) {
    clearTimeout(timer);
    activity=name;
    apply(gesture);
    if (delay) timer=setTimeout(()=>act('idle'),delay);
  }
  return {
    sync,
    typing(hasText) { act(hasText?'listen':'idle',hasText?2200:0); },
    thinking() { act('think'); },
    searching() { act('work'); },
    speaking() { if (activity!=='speak') act('speak'); },
    idle() { act('idle'); },
    // Only the public presentation cue enters the renderer.
    show(cue,reply=false) {
      outward=cue;
      if (visi) {
        try { setFace(); } catch { failed(); }
      }
      if (reply) act('speak',1400,true);
      else act('idle');
    }
  };
}

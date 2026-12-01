export function dragCart(el, key) {
  let start, moved = false;
  function place(x, y) {
    const clamp = (v, max, size) => Math.max(8, Math.min(v, max - size - 8));
    Object.assign(el.style, {position:'fixed', left:clamp(x,innerWidth,el.offsetWidth)+'px',
      top:clamp(y,innerHeight,el.offsetHeight)+'px', right:'auto', bottom:'auto', transform:'none'});
  }
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved) && saved.length === 2 && saved.every(Number.isFinite)) place(...saved);
  } catch {}
  const resize = () => { if (el.style.position) place(parseFloat(el.style.left),parseFloat(el.style.top)); };
  const down = e => {
    if (!e.isPrimary || e.button !== 0) return;
    const rect = el.getBoundingClientRect();
    start = { id:e.pointerId, x:e.clientX, y:e.clientY, left:rect.left, top:rect.top };
    moved = false;
    e.target.setPointerCapture(e.pointerId);
  };
  const move = e => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!moved && Math.hypot(dx, dy) < 7) return;
    moved = true;
    place(start.left + dx, start.top + dy);
  };
  const end = e => {
    if (!start || e.pointerId !== start.id) return;
    if (moved) {
      try { localStorage.setItem(key, JSON.stringify([parseFloat(el.style.left), parseFloat(el.style.top)])); } catch {}
    }
    start = undefined;
  };
  const click = e => {
    if (!moved || !e.detail) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    moved = false;
  };
  const events = { pointerdown:down, pointermove:move, pointerup:end, pointercancel:end, lostpointercapture:end, click };
  Object.entries(events).forEach(([type, listener]) => el.addEventListener(type, listener, true));
  window.addEventListener('resize', resize);
  return () => {
    Object.entries(events).forEach(([type, listener]) => el.removeEventListener(type, listener, true));
    window.removeEventListener('resize', resize);
  };
}

import { reducedMotion } from "./motion.js?v=c1bf46445138";

export function initMusic() {
  const section = document.getElementById('music');
  if (!section) return;
  const rail = section.querySelector('.music-poster__rail');
  const stages = [...rail.querySelectorAll('.music-poster__stage')];
  const names = stages.map(stage => stage.querySelector('h3').textContent.trim());
  const position = section.querySelector('.music-poster__position');
  const previous = section.querySelector('.music-poster__previous');
  const next = section.querySelector('.music-poster__next');
  const poster = section.querySelector('.music-poster');
  const last = stages.length - 1;
  if (last < 1) return;

  let frame = -1;
  let animation = 0;
  let wheelSettle;
  let drag = null;
  let lastWheelTime = -Infinity;
  let lastWheelDirection = 0;
  section.style.setProperty('--steps', last);
  section.dataset.pin = '';
  rail.classList.add('music-poster__stack');
  const entrance = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    rail.dataset.entered = '';
    entrance.disconnect();
  });
  entrance.observe(rail);

  function paintStack(frame) {
    stages.forEach((stage, i) => {
      const enter = i === 0 ? 1 : Math.max(0, Math.min(1, frame - i + 1));
      const depth = Math.max(0, frame - i);
      const remaining = (1 - enter) ** 1.45;
      const shade = Math.min(depth * .38, .76);
      stage.style.visibility = enter > 0 ? 'visible' : 'hidden';
      stage.setAttribute('aria-hidden', String(i !== Math.round(frame)));
      stage.style.setProperty('--shade', shade);
      if (reducedMotion.matches) {
        stage.style.transform = 'none';
        stage.style.opacity = enter;
        return;
      }
      const y = remaining * 112 - depth * 2.4;
      const tilt = remaining * 13 - depth * 6;
      const turn = remaining * (i % 2 ? 2.8 : -2.8);
      const scale = (1 - depth * .045) * (1 - remaining * .06);
      stage.style.opacity = 1;
      stage.style.transform = `translateY(${y}%) perspective(1400px) rotateX(${tilt}deg) rotateZ(${turn}deg) scale(${scale})`;
    });
  }

  const clamp = (value, max) => Math.max(0, Math.min(max, value));

  // Each slide rests briefly around its scroll position, including before the pin releases.
  const rest = .12;
  function render() {
    const travel = section.offsetHeight - poster.offsetHeight;
    if (!travel) return;
    const step = clamp(-section.getBoundingClientRect().top / travel * last, last);
    const base = Math.floor(step);
    const blend = clamp((step - base - rest) / (1 - 2 * rest), 1);
    const value = base + blend;
    if (frame === value) return;
    frame = value;
    paintStack(reducedMotion.matches ? Math.round(frame) : frame);
    const progress = frame / last;
    position.value = Math.round(progress * 1000);
    position.style.setProperty('--progress', progress * 100 + '%');
    position.setAttribute('aria-valuetext', names[Math.round(frame)]);
    previous.disabled = frame === 0;
    next.disabled = frame === last;
  }

  function seek(step) {
    const top = window.scrollY + section.getBoundingClientRect().top;
    const travel = section.offsetHeight - poster.offsetHeight;
    window.scrollTo({ top: top + travel * clamp(step, last) / last, behavior: 'instant' });
    render();
  }

  function stopAnimation() {
    clearTimeout(wheelSettle);
    cancelAnimationFrame(animation);
    animation = 0;
  }

  function go(target) {
    stopAnimation();
    if (target < 0 || target > last) return;
    const travel = section.offsetHeight - poster.offsetHeight;
    const start = clamp(-section.getBoundingClientRect().top / travel * last, last);
    if (reducedMotion.matches || Math.abs(target - start) < .001) {
      seek(target);
      return;
    }
    const duration = 300 + 560 * Math.min(1.4, Math.abs(target - start));
    const started = performance.now();
    function advance(now) {
      const t = Math.min(1, (now - started) / duration);
      seek(start + (target - start) * (1 - Math.cos(Math.PI * t)) / 2);
      animation = t < 1 ? requestAnimationFrame(advance) : 0;
    }
    animation = requestAnimationFrame(advance);
  }

  function seekFrame(value) {
    const f = clamp(value, last);
    const base = Math.floor(f);
    seek(Number.isInteger(f) ? f : base + rest + (f - base) * (1 - 2 * rest));
  }

  function stepBy(direction) {
    go(direction > 0 ? Math.floor(frame + .001) + 1 : Math.ceil(frame - .001) - 1);
  }

  previous.addEventListener('click', () => stepBy(-1));
  next.addEventListener('click', () => stepBy(1));
  position.addEventListener('input', () => {
    stopAnimation();
    seekFrame(Number(position.value) / 1000 * last);
  });
  rail.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home' || event.key === 'End') go(event.key === 'Home' ? 0 : last);
    else stepBy(event.key === 'ArrowRight' ? 1 : -1);
  });

  // Vertical touch and trackpad gestures, scrollbar and page keys use native page scroll.
  section.addEventListener('wheel', event => {
    if (event.ctrlKey) return;
    const top = section.getBoundingClientRect().top;
    const travel = section.offsetHeight - poster.offsetHeight;
    if (top > 1 || -top > travel + 1) return;
    const horizontal = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY);
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? poster.clientHeight : 1;
    const delta = (horizontal ? event.deltaX || event.deltaY : event.deltaY) * units;
    if (!delta) return;
    const direction = Math.sign(delta);
    const time = performance.now();
    const continuing = time - lastWheelTime < 150 && direction === lastWheelDirection;
    lastWheelTime = time;
    lastWheelDirection = direction;
    if (direction > 0 ? next.disabled : previous.disabled) {
      if (!animation) return;
      event.preventDefault();
      return;
    }
    if (!horizontal && (event.deltaMode !== 0 || (Number.isInteger(delta) && Math.abs(delta) >= 48))) {
      event.preventDefault();
      if (!continuing || !animation) stepBy(direction);
    } else {
      stopAnimation();
      if (horizontal) {
        event.preventDefault();
        seekFrame(frame + delta / rail.clientWidth);
        wheelSettle = setTimeout(() => go(Math.round(frame)), 180);
      }
    }
  }, { passive: false });

  rail.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    stopAnimation();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: frame, moved: false };
    rail.setPointerCapture(event.pointerId);
  });
  rail.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = drag.x - event.clientX;
    if (!drag.moved && (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(drag.y - event.clientY))) return;
    drag.moved = true;
    seekFrame(drag.start + dx / rail.clientWidth);
  });
  rail.addEventListener('pointerup', event => {
    if (drag?.id === event.pointerId && drag.moved) go(Math.round(frame));
  });
  rail.addEventListener('lostpointercapture', () => { drag = null; });

  window.addEventListener('scroll', render, { passive: true });
  window.addEventListener('pointerdown', stopAnimation, { capture: true, passive: true });
  window.addEventListener('keydown', stopAnimation, { capture: true });
  reducedMotion.addEventListener('change', () => {
    stopAnimation();
    frame = -1;
    render();
  });
  new ResizeObserver(render).observe(section);
  section.querySelector('.music-poster__transport').hidden = false;
  render();
}

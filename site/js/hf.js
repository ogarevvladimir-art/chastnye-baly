// Hero seam and the two scroll-selected ball formats.

const DOCK_TRAVEL = 1.0436; // путь слова до шва, em гиганта: (528 → 887) / 344
const CAP = 0.05; // от верха строки «БАЛЫ» (lh 0,85) до верха букв, em

export function initHF() {
  const hf = document.querySelector(".hf");
  if (!hf) return;
  const formats = hf.querySelector(".s-formats");
  const track = hf.querySelector(".hf__track");
  const word = hf.querySelector(".hf__word");
  const halves = [...formats.querySelectorAll(".fmt")];
  const desk = matchMedia("(min-width: 1024px)");
  const scene = hf.closest(".hf-scroll");
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const [priv, corp] = halves;
  const privatePhoto = priv.querySelector(".fmt__photo");

  const flag = (name, on) => hf.toggleAttribute("data-" + name, on);

  const clamp = (value) => Math.max(0, Math.min(1, value));
  const pinnedStart = () => scene.getBoundingClientRect().top + scrollY + formats.offsetTop;
  const pinnedTravel = () => scene.offsetHeight - hf.offsetHeight;
  let progress = 0;
  let raf = 0;
  const check = () => {
    raf = 0;
    // Sample geometry before updating styles, including on a fast change of direction.
    const height = document.documentElement.clientHeight;
    const remaining = (top, end) => clamp((top / height - end) / (1 - end));
    const copy = remaining(priv.getBoundingClientRect().top, 0.08);
    const photo = remaining(privatePhoto.getBoundingClientRect().top, 0.54);

    if (desk.matches) {
      const t = clamp(((scrollY - pinnedStart()) / Math.max(1, pinnedTravel()) - 0.16) / 0.68);
      const remain = track.getBoundingClientRect().bottom - word.getBoundingClientRect().bottom;
      const fs = parseFloat(getComputedStyle(track).fontSize);
      // Hold the two readable endpoints and ease the shared edge through the middle.
      progress = motion.matches ? t * t * (3 - 2 * t) : Number(t >= 0.5);
      formats.style.setProperty("--fmt-progress", progress.toFixed(5));
      const state = progress < 0.5 ? "private" : "corporate";
      if (formats.dataset.state !== state) {
        formats.dataset.state = state;
        hf.dataset.formats = state;
      }
      flag("docked", remain < 1);
      flag("seam", remain < (DOCK_TRAVEL * fs) / 2);
    } else if (motion.matches) {
      const arrival = clamp(corp.getBoundingClientRect().top / height);
      corp.style.setProperty("--fmt-arrival", arrival.toFixed(4));
    }
    if (motion.matches) {
      priv.style.setProperty("--fmt-copy-entry", copy.toFixed(4));
      privatePhoto.style.setProperty("--fmt-photo-entry", photo.toFixed(4));
    }
  };
  const schedule = () => raf || (raf = requestAnimationFrame(check));
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  motion.addEventListener("change", schedule);

  const part = (half, sel) => half.querySelector(sel);
  const place = () => {
    for (const name of ["--drop", "--lw-p", "--lw-c"]) hf.style.removeProperty(name);
    if (!desk.matches) return;
    hf.style.setProperty("--lw-p", part(priv, ".fmt__link").offsetWidth + "px");
    hf.style.setProperty("--lw-c", part(corp, ".fmt__link").offsetWidth + "px");
    const u = (Math.min(document.documentElement.clientWidth, 1920) - 128) / 1312;
    const s = Math.min(u, formats.offsetHeight / 900);
    const descs = [part(priv, ".fmt__desc"), part(corp, ".fmt__desc")];
    const low = Math.max(...descs.map((d) => d.offsetTop + d.offsetHeight));
    const fs = parseFloat(getComputedStyle(track).fontSize);
    // Название в наведении (x «корпоративных» сдвигается на −360u) заходит под колонку описания с зазором меньше 24?
    const under = (title, dx, desc) =>
      title.offsetLeft + dx < desc.offsetLeft + desc.offsetWidth + 24 &&
      title.offsetLeft + dx + title.offsetWidth + 24 > desc.offsetLeft;
    let drop = Math.max(313 * s, low + 24 - CAP * fs);
    if (under(part(priv, ".fmt__title"), 0, descs[0]) || under(part(corp, ".fmt__title"), -360 * u, descs[1])) {
      drop = Math.max(drop, low + 24 + 73 * s);
    }
    hf.style.setProperty("--drop", drop.toFixed(1) + "px");
  };
  new ResizeObserver(place).observe(formats);
  document.fonts.ready.then(place);

  // In the stacked layout, let even a tall card finish scrolling before the next covers it.
  const cardHeight = new ResizeObserver(() => {
    if (!desk.matches) priv.style.setProperty("--private-height", priv.offsetHeight + "px");
  });
  cardHeight.observe(priv);

  const layout = () => {
    scene.toggleAttribute("data-pin", desk.matches);
    if (!desk.matches) {
      formats.dataset.state = "rest";
      delete hf.dataset.formats;
      flag("docked", false);
      flag("seam", false);
    }
    check();
  };
  layout();
  desk.addEventListener("change", layout);

  // Bring a keyboard-focused link to its fully readable endpoint.
  formats.addEventListener("focusin", (event) => {
    const half = event.target.closest(".fmt");
    if (!desk.matches || !half || !event.target.matches(":focus-visible")) return;
    const target = half === corp ? 1 : 0;
    if (progress !== target) {
      window.scrollTo({ top: pinnedStart() + target * pinnedTravel(), behavior: "instant" });
    }
  });

  initHeroFilm(hf, motion);
}

function initHeroFilm(hf, motion) {
  const film = hf.querySelector(".s-hero__film");
  const button = hf.querySelector(".s-hero__toggle");
  if (!film || !button || !film.canPlayType("video/mp4")) return;

  const portrait = matchMedia("(orientation: portrait)");
  let visible = false;
  let enabled = motion.matches && !navigator.connection?.saveData;
  const sync = () => {
    if (!enabled || !visible || document.hidden) {
      film.pause();
      return;
    }
    const src = portrait.matches ? "img/hero/ball-mobile.mp4" : "img/hero/ball.mp4";
    if (film.getAttribute("src") !== src) {
      film.removeAttribute("data-ready");
      film.src = src;
    }
    film.play().catch((err) => {
      if (err.name === "NotAllowedError") enabled = false;
    });
  };

  const update = () => {
    button.toggleAttribute("data-playing", !film.paused);
    button.setAttribute("aria-label", film.paused ? "Воспроизвести видео" : "Приостановить видео");
  };
  film.addEventListener("playing", () => {
    film.toggleAttribute("data-ready", true);
    update();
  });
  film.addEventListener("pause", update);
  // WebKit can pause during its native loop seek. Respect manual and offscreen pauses.
  film.addEventListener("seeked", () => {
    if (film.paused && film.currentTime < 0.25 && enabled) sync();
  });
  film.addEventListener("error", () => {
    film.removeAttribute("data-ready");
    button.hidden = true;
    enabled = false;
  });
  button.hidden = false;
  button.addEventListener("click", () => {
    enabled = film.paused;
    sync();
  });
  motion.addEventListener("change", () => {
    if (!motion.matches) {
      enabled = false;
      sync();
    }
  });
  portrait.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(([entry]) => {
    // The pinned formats keep the bottom edge of the hero at y = 0.
    visible = entry.intersectionRatio >= 0.01;
    sync();
  }, { threshold: 0.01 }).observe(film);
}

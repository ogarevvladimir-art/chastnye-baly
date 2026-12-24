// Current scroll scenes and interactions. Section 10 uses portfolio.js.
import { initMusic } from "./music-poster.js?v=93996faaeaaf";
import { hoverStates } from "./states.js?v=ff75834c0694";
import { reducedMotion } from "./motion.js?v=c1bf46445138";
import { createSwitch, setPositions, tabs, swipe, scrollSteps } from "./switch.js?v=5fdc251fddc9";

const desk = matchMedia("(min-width: 1024px)");

function initPrep() {
  const s = document.querySelector(".s-prep");
  if (!s) return;
  const steps = [...s.querySelectorAll(".prep__step")];
  steps.forEach((p, i) => (p.dataset.key = String(i + 1)));
  hoverStates(s, steps);
}

function initEvening() {
  const s = document.querySelector(".s-evening");
  if (!s) return;
  const steps = [...s.querySelectorAll(".eve__step")];
  const sceneContent = [...s.querySelectorAll(".eve__fig, .eve__text")];
  const note = s.querySelector(".eve__note");
  const probe = s.querySelector(".eve__probe");
  const track = s.querySelector(".eve__track");
  const stage = s.querySelector(".eve__stage");

  const fit = () => {
    const sceneBottom = Math.max(...sceneContent.map((el) => el.offsetTop + el.offsetHeight));
    s.style.setProperty("--eve-content-end", sceneBottom + "px");
    const contentBottom = sceneBottom + parseFloat(getComputedStyle(note).marginTop) + note.offsetHeight;
    const pin = !reducedMotion.matches && contentBottom + 24 <= probe.offsetHeight;
    if (pin === s.hasAttribute("data-pin")) return;
    if (!pin) {
      s.removeAttribute("data-pin");
      return;
    }
    // Settle the stacked list into one scene before enabling crossfades.
    s.dataset.pin = "initial";
    stage.getBoundingClientRect();
    s.dataset.pin = "";
  };

  const sw = createSwitch({ count: steps.length, loop: false, onChange: (i) => setPositions(steps, i) });
  sw.go(1, true);
  fit();
  reducedMotion.addEventListener("change", fit);
  addEventListener("resize", fit);
  document.fonts.ready.then(fit);
  // The root observer updates --vw after window resize. Measure the final photo and caption sizes.
  const sceneResize = new ResizeObserver(() => requestAnimationFrame(fit));
  sceneContent.forEach(el => sceneResize.observe(el));
  scrollSteps(track, stage, steps.length, (i) => sw.go(i), () => s.hasAttribute("data-pin"));
}

function initDancemaster() {
  if (!("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.dataset.entered = "";
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: .12 });
  document.querySelectorAll("#dancemaster .invitation__photo").forEach(photo => observer.observe(photo));
}

function initShow() {
  const section = document.querySelector(".show-focus");
  if (!section) return;
  const poster = section.querySelector(".show-focus__poster");
  const frame = section.querySelector(".show-focus__frame");
  const list = section.querySelector(".show-focus__formats");
  const buttons = [...list.querySelectorAll("[role=tab]")];
  const slides = buttons.map((button, i) => [
    frame.children[i],
    section.querySelectorAll(".show-focus__name")[i],
    document.getElementById(button.getAttribute("aria-controls")),
  ]);
  const select = tabs(list, buttons, seek);
  const sw = createSwitch({
    count: buttons.length,
    onChange(step) {
      slides.forEach((parts, i) => {
        const active = step === i + 1;
        for (const part of parts) {
          part.toggleAttribute("data-active", active);
          part.setAttribute("aria-hidden", String(!active));
        }
      });
      select(step);
    },
  });

  section.style.setProperty("--show-steps", buttons.length - 1);
  section.dataset.pin = "initial";
  const fit = () => section.style.setProperty("--show-top", Math.min(0, innerHeight - poster.offsetHeight) + "px");
  // Measuring the poster commits the first frame before transitions are enabled.
  fit();
  section.dataset.pin = "";
  new ResizeObserver(fit).observe(poster);
  window.addEventListener("resize", fit);
  sw.go(1, true);
  const stepTop = scrollSteps(section, poster, buttons.length, sw.go);
  function seek(step) {
    const y = stepTop(step);
    if (y !== null) window.scrollTo({ top: y, behavior: "instant" });
    sw.go(step);
  }
  swipe(frame, {
    onNext: () => seek(sw.index % buttons.length + 1),
    onPrev: () => seek(sw.index === 1 ? buttons.length : sw.index - 1),
  });
}

function initAssistant() {
  const section = document.querySelector(".s-assistant");
  if (!section) return;
  const stage = section.querySelector(".asst__stage");
  const list = section.querySelector(".asst__list");
  const cards = [...list.children];
  const bar = document.createElement("div");
  bar.className = "asst__tabs";
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-labelledby", "asst-h");
  const buttons = cards.map((card) => {
    const button = document.createElement("button");
    button.type = "button";
    button.id = card.id + "-tab";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", card.id);
    const number = document.createElement("span");
    number.textContent = card.querySelector(".asst__num").textContent;
    number.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "asst__tab-name";
    name.textContent = card.querySelector("h3").getAttribute("aria-label");
    button.append(number, name);
    bar.append(button);
    return button;
  });
  list.before(bar);

  section.style.setProperty("--asst-intervals", cards.length - 1);
  const select = tabs(bar, buttons, seek);
  let active = 0;
  function show(n) {
    if (active === n) return;
    active = n;
    section.dataset.state = String(n);
    cards.forEach((card, i) => {
      card.inert = section.hasAttribute("data-switcher") && i + 1 !== n;
    });
    select(n);
  }

  function fit() {
    const top = Math.min(0, document.documentElement.clientHeight - stage.offsetHeight);
    stage.style.setProperty("--asst-pin-top", top + "px");
  }
  function layout() {
    const pin = !reducedMotion.matches;
    const interactive = pin || desk.matches;
    const entering = pin && !section.hasAttribute("data-pin");
    section.toggleAttribute("data-pin", pin);
    if (entering) section.dataset.pin = "initial";
    section.toggleAttribute("data-switcher", interactive);
    cards.forEach((card, i) => {
      if (interactive) {
        card.setAttribute("role", "tabpanel");
        card.setAttribute("aria-labelledby", buttons[i].id);
        card.tabIndex = 0;
      } else {
        card.removeAttribute("role");
        card.removeAttribute("aria-labelledby");
        card.removeAttribute("tabindex");
      }
    });
    active = 0;
    show(Number(section.dataset.state));
    // The stage measurement commits the first topic without fading the static list.
    fit();
    if (entering) section.dataset.pin = "";
  }
  layout();
  const stepTop = scrollSteps(section, stage, cards.length, show, () => section.hasAttribute("data-pin"));
  function seek(n) {
    if (section.hasAttribute("data-pin")) {
      const y = stepTop(n);
      if (y !== null) window.scrollTo({ top: y, behavior: "instant" });
    }
    show(n);
  }
  buttons.forEach((button, i) => {
    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse" && !section.hasAttribute("data-pin")) show(i + 1);
    });
  });
  desk.addEventListener("change", layout);
  reducedMotion.addEventListener("change", layout);
  new ResizeObserver(fit).observe(stage);
  window.addEventListener("resize", fit);
}

// 07 (десктоп «в экран», Ц3): лесенка фрагментов стоит низом на экран − 102k, ступени 0 / 40k / 80k, высоты фрагментов h_i
// (метка + 12,6 + капс) — px. k — наибольшее ≤ s, при котором фрагмент 1 на 24 ниже фразы (низ 104 + 168k),
// а фрагмент 2 (и 3 — он ещё ниже) — на 24 ниже гиганта (низ 104 + 356k)
function initLessons() {
  const s = document.querySelector(".s-lessons");
  if (!s) return;
  const steps = [...s.querySelectorAll(".less__step")];
  const OFFS = [0, 40, 80];
  const fit = () => {
    if (!desk.matches) return s.style.removeProperty("--k7");
    const u = (Math.min(document.documentElement.clientWidth, 1920) - 128) / 1312;
    const h = s.clientHeight;
    const hs = steps.map((st) => st.querySelector(".less__stage").getBoundingClientRect().height + 12.6
      + st.querySelector(".less__text").getBoundingClientRect().height);
    const fits = (k) => {
      const top = h - 102 * k - Math.max(...hs.map((c, i) => OFFS[i] * k + c));
      return top >= 128 + 168 * k && top + 40 * k >= 128 + 356 * k;
    };
    let k = Math.min(u, h / 900);
    while (k > 0.3 && !fits(k)) k -= 0.005;
    s.style.setProperty("--k7", k.toFixed(4) + "px");
  };
  new ResizeObserver(fit).observe(s);
  document.fonts.ready.then(fit);
}

// Каждый блок отдельно: ошибка в одном не останавливает остальные
export function initBlocks() {
  for (const init of [initPrep, initEvening, initMusic, initDancemaster, initShow, initAssistant, initLessons]) {
    try {
      init();
    } catch (err) {
      console.error(err);
    }
  }
}

// Only the portion of the header on light paper switches to ink. A logo
// straddling a panel edge must remain legible on both sides.
export function initHeader() {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const logo = header.querySelector(".logo");
  const button = header.querySelector(".site-header__menu");
  const parts = [logo.parentElement, button];
  const zones = [...document.querySelectorAll('[data-header="light"]')];

  // Reuse the original path, without duplicating interactive elements or IDs.
  const ink = document.createElement("div");
  ink.className = "site-header__in site-header__ink";
  ink.setAttribute("aria-hidden", "true");
  const mark = logo.cloneNode(false);
  const path = document.createElementNS(logo.namespaceURI, "use");
  path.setAttribute("href", "#logo-path");
  mark.append(path);
  const label = document.createElement("span");
  label.className = "site-header__ink-label";
  label.textContent = button.getAttribute("aria-label");
  ink.append(mark, label);
  header.append(ink);

  // Join closed rectangles at the origin. Even-odd fill excludes photographs
  // inside the panel. The gradient uses the complementary area.
  const box = ({ left: l, top: t, right: r, bottom: b }) =>
    `${l}px ${t}px, ${r}px ${t}px, ${r}px ${b}px, ${l}px ${b}px, ${l}px ${t}px, 0 0`;
  let frame = 0;
  const schedule = () => frame ||= requestAnimationFrame(paint);

  function paint() {
    frame = 0;
    const rects = [];
    for (const zone of zones) {
      const area = zone.getBoundingClientRect();
      if (area.top >= 120 || area.bottom <= 0) continue;
      rects.push(area);
      for (const photo of zone.querySelectorAll(".dress__leaf img, .portfolio-cover")) {
        const image = photo.getBoundingClientRect();
        if (!image.width || image.top >= 120 || image.bottom <= 0) continue;
        // Desktop portraits use object-fit: contain. Leave the letterbox on paper.
        if (photo.tagName === "IMG" && getComputedStyle(photo).objectFit === "contain") {
          const ratio = photo.getAttribute("width") / photo.getAttribute("height");
          const w = Math.min(image.width, image.height * ratio);
          const h = w / ratio;
          rects.push(new DOMRect(image.x + (image.width - w) / 2, image.y + (image.height - h) / 2, w, h));
        } else rects.push(image);
      }
    }
    const cut = rects.map(box).join(", ");
    // Keep the original per-control centre flags for diagnostics.
    const over = parts.map(part => {
      if (!cut) return false;
      const bounds = part.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      return rects.filter(r => x >= r.left && x < r.right && y >= r.top && y < r.bottom).length % 2 === 1;
    });
    parts.forEach((part, i) => {
      if (over[i] === (part.dataset.over === "light")) return;
      if (over[i]) part.dataset.over = "light";
      else delete part.dataset.over;
    });
    const variant = over[1] ? "light" : "dark";
    if (header.dataset.variant !== variant) header.dataset.variant = variant;
    const style = header.style;
    if (cut) style.setProperty("--paper", cut);
    else style.removeProperty("--paper");
    header.toggleAttribute("data-panel", !!cut);
    // The top of the hero already has its own gradient.
    style.setProperty("--shade", Math.min(1, Math.max(0, scrollY / 120)).toFixed(3));
  }

  // Recheck the final geometry after a jump, including Web Animations that
  // finish without another scroll or intersection notification in WebKit.
  let timer;
  function settle() {
    schedule();
    for (const zone of zones) {
      for (const animation of zone.getAnimations()) animation.finished.then(schedule, schedule);
    }
  }
  addEventListener("scroll", () => {
    schedule();
    clearTimeout(timer);
    timer = setTimeout(settle, 120);
  }, { passive: true });
  addEventListener("pageshow", settle);
  addEventListener("resize", schedule);
  const resize = new ResizeObserver(schedule);
  resize.observe(document.body);
  zones.forEach(el => resize.observe(el));
  paint();
}

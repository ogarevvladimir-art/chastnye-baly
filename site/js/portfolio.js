export function initPortfolio() {
  const gallery = document.querySelector(".portfolio__albums");
  const reader = document.querySelector(".portfolio-reader");
  if (!gallery || typeof reader?.showModal !== "function") return;

  const albums = [...gallery.querySelectorAll(".portfolio-album")];
  if (!albums.length) return;
  const section = gallery.closest(".portfolio");
  const legend = section.querySelector(".portfolio__legend");
  const range = legend.querySelector(".portfolio__range");
  const arrows = legend.querySelector(".portfolio__arrows");
  const paging = reader.querySelector(".portfolio-reader__paging");
  const prev = paging.querySelector('[data-turn="-1"]');
  const next = paging.querySelector('[data-turn="1"]');
  const position = paging.querySelector(".portfolio-reader__position");
  const pad = (n) => String(n).padStart(2, "0");
  const stage = section.querySelector(".portfolio__inner");
  const phone = matchMedia("(max-width: 599px)");
  let perPage, lastPage;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const pictures = albums.map(album => album.querySelector(".portfolio-cover__book img"));
  const clamp = n => Math.max(0, Math.min(1, n));
  let page = -1;
  let nearby = false;
  let lastPosition = NaN;

  function prepareImages() {
    pictures.slice(Math.max(0, page - 1), page + 4).forEach(image => { image.loading = "eager"; });
  }

  function scrollTravel() {
    return section.offsetHeight - stage.offsetHeight;
  }

  function syncPage() {
    if (reader.open) return;
    const top = section.getBoundingClientRect().top;
    const travel = scrollTravel();
    const at = travel > 0 ? clamp(-top / travel) * lastPage : 0;
    const first = Math.round(at);
    const entry = 0.55 * clamp(top / Math.max(1, stage.offsetHeight));
    const position = reduced.matches || phone.matches ? first : at - entry;
    if (position === lastPosition && first === page) return;
    lastPosition = position;

    const focused = document.activeElement?.closest(".portfolio-album");
    albums.forEach((album, index) => {
      const offset = index - position - (perPage - 1) / 2;
      const active = index >= first && index < first + perPage;
      album.toggleAttribute("data-preview", !active);
      album.querySelector("summary").tabIndex = active ? 0 : -1;
      album.hidden = reduced.matches ? !active : Math.abs(offset) > 2.25;
      if (album.hidden) return;
      album.style.setProperty("--offset", offset.toFixed(4));
      album.style.setProperty("--level", (clamp(offset / 2 + 0.5) - 0.5).toFixed(4));
    });
    if (page !== first) {
      page = first;
      if (nearby) prepareImages();
      const end = Math.min(first + perPage, albums.length);
      range.textContent = (end === first + 1 ? pad(end) : pad(first + 1) + "–" + pad(end)) + " / " + pad(albums.length);
    }
    if (focused?.hasAttribute("data-preview")) albums[first].querySelector("summary").focus({ preventScroll: true });
  }

  function goToPage(index, smooth = false) {
    if (!lastPage || index < 0 || index > lastPage) return false;
    const top = window.scrollY + section.getBoundingClientRect().top;
    window.scrollTo({ top: top + scrollTravel() * index / lastPage, behavior: smooth && !reduced.matches ? "smooth" : "instant" });
    syncPage();
    return true;
  }

  function layout() {
    perPage = phone.matches ? 1 : Math.min(2, albums.length);
    lastPage = albums.length - perPage;
    section.style.setProperty("--case-steps", lastPage);
    gallery.dataset.strip = lastPage ? "long" : "short";
    arrows.toggleAttribute("hidden", !lastPage);
    page = -1;
    syncPage();
  }
  section.dataset.paired = "";
  legend.hidden = false;
  albums.forEach((album, index) => {
    album.querySelector(".portfolio-cover__number").textContent = pad(index + 1);
    const cover = album.querySelector("summary");
    const title = cover.querySelector(".portfolio-cover__name").textContent.trim();
    cover.setAttribute("aria-label", pad(index + 1) + " " + title + ". Открыть альбом");
    cover.setAttribute("aria-haspopup", "dialog");
    if (albums.length > 1) cover.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight");
  });
  layout();
  phone.addEventListener("change", layout);
  new IntersectionObserver(([entry]) => {
    nearby = entry.isIntersecting;
    syncPage();
    if (nearby) prepareImages();
  }, { rootMargin: "100% 0px" }).observe(section);
  window.addEventListener("scroll", () => { if (nearby) syncPage(); }, { passive: true });
  new ResizeObserver(syncPage).observe(section);
  reduced.addEventListener("change", () => { lastPosition = NaN; syncPage(); });

  // Horizontal gestures use the same document position as the vertical wheel.
  function panTo(offset) {
    const consumed = Math.max(0, Math.min(scrollTravel(), offset)) + section.getBoundingClientRect().top;
    if (Math.abs(consumed) < 0.5) return false;
    window.scrollBy({ top: consumed, behavior: "instant" });
    syncPage();
    return true;
  }

  section.addEventListener("wheel", (event) => {
    if (reader.open || event.ctrlKey || !lastPage) return;
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    const rect = section.getBoundingClientRect();
    if (rect.top > 1 || rect.bottom < stage.offsetHeight - 1) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.offsetHeight : 1;
    if (panTo(-rect.top + event.deltaX * unit)) event.preventDefault();
  }, { passive: false });

  let touch = null;
  section.addEventListener("touchstart", (event) => {
    const point = event.touches[0];
    touch = !reader.open && lastPage && event.touches.length === 1
      ? { id: point.identifier, x: point.clientX, y: point.clientY, start: -section.getBoundingClientRect().top,
          pitch: phone.matches ? gallery.clientWidth : albums[page + 1].getBoundingClientRect().left - albums[page].getBoundingClientRect().left, page, dragging: false }
      : null;
  }, { passive: true });
  section.addEventListener("touchmove", (event) => {
    if (!touch || event.touches.length !== 1) return;
    const point = event.touches[0];
    const dx = touch.x - point.clientX;
    if (!touch.dragging) {
      if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(touch.y - point.clientY) * 1.25) return;
      touch.dragging = true;
    }
    panTo(touch.start + dx / Math.max(1, touch.pitch) * scrollTravel() / lastPage);
    if (event.cancelable) event.preventDefault();
  }, { passive: false });
  section.addEventListener("touchcancel", () => { touch = null; });
  section.addEventListener("touchend", (event) => {
    const end = event.changedTouches[0];
    if (!touch || touch.id !== end.identifier) return;
    const dx = touch.x - end.clientX;
    const dy = touch.y - end.clientY;
    const gesture = touch;
    touch = null;
    if (gesture.dragging || (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 1.25)) {
      const destination = Math.abs(dx) > 30 && page === gesture.page ? page + Math.sign(dx) : page;
      goToPage(Math.max(0, Math.min(lastPage, destination)), gesture.dragging);
      if (event.cancelable) event.preventDefault();
    }
  }, { passive: false });

  gallery.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (direction && goToPage(page + direction)) event.preventDefault();
  });

  let current = -1;
  // The dialog scrolls independently. Release the old story on every turn.
  let entrances;
  function revealStory(story) {
    if (reduced.matches || document.documentElement.classList.contains("no-motion")) return;
    entrances = new IntersectionObserver((entries, observer) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || observer !== entrances) continue;
        observer.unobserve(target);
        const reveal = () => {
          if (entrances !== observer) return;
          target.removeAttribute("data-waiting");
          target.dataset.entered = "";
        };
        const image = target.querySelector("img");
        if (image && !image.complete) image.decode().then(reveal, reveal);
        else reveal();
      }
    }, { root: reader });
    story.querySelectorAll("picture, .portfolio-story__facts").forEach(item => {
      item.dataset.waiting = "";
      entrances.observe(item);
    });
  }

  function restoreStory() {
    if (current < 0) return;
    entrances?.disconnect();
    entrances = null;
    const story = reader.querySelector(".portfolio-story");
    story.querySelectorAll("[data-waiting], [data-entered]").forEach(item => {
      item.removeAttribute("data-waiting");
      item.removeAttribute("data-entered");
    });
    albums[current].append(story);
  }

  function showAlbum(index) {
    restoreStory();
    const story = albums[index].querySelector(".portfolio-story");
    current = index;
    reader.setAttribute("aria-labelledby", story.getAttribute("aria-labelledby"));
    reader.append(story);
    position.textContent = pad(index + 1) + " / " + pad(albums.length);
    prev.disabled = index === 0;
    next.disabled = index === albums.length - 1;
    if (reader.open) {
      const heading = story.querySelector("h3");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    } else {
      reader.showModal();
    }
    reader.scrollTop = 0;
    revealStory(story);
  }

  gallery.addEventListener("click", (event) => {
    const cover = event.target.closest(".portfolio-cover");
    if (!cover || cover.parentElement.open) return;
    const index = albums.indexOf(cover.parentElement);
    if (index < 0) return;
    event.preventDefault();
    if (current < 0) showAlbum(index);
  });

  paging.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-turn]");
    if (button && !button.disabled) showAlbum(current + Number(button.dataset.turn));
  });

  reader.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const button = { ArrowLeft: prev, ArrowRight: next }[event.key];
    if (button) {
      event.preventDefault();
      if (!button.disabled) button.click();
    }
  });

  reader.addEventListener("close", () => {
    const cover = albums[current].querySelector("summary");
    restoreStory();
    syncPage();
    if (albums[current].hasAttribute("data-preview")) goToPage(Math.min(current, lastPage));
    current = -1;
    reader.removeAttribute("aria-labelledby");
    cover.focus({ preventScroll: true });
  });
}

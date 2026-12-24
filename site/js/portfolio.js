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
  const limit = (n, low, high) => Math.max(low, Math.min(high, n));
  const clamp = n => limit(n, 0, 1);
  const bound = n => limit(n, 0, lastPage);
  let page = -1;
  let nearby = false;
  let lastPosition = NaN;
  let touch = null;
  const settleTime = 58; // Damping time in ms, independent of display refresh rate.
  let frame = 0, scrollPosition = 0, goal = 0, lead, lastFrame, lastScroll;
  const destination = () => frame ? Math.round(scrollPosition) : page;

  function prepareImages() {
    pictures.slice(Math.max(0, page - 1), page + 4).forEach(image => { image.loading = "eager"; });
  }

  function scrollTravel() {
    return section.offsetHeight - stage.offsetHeight;
  }

  function draw(position, first = Math.round(position)) {
    if (position === lastPosition && first === page) return;
    lastPosition = position;

    const focused = first !== page ? document.activeElement?.closest(".portfolio-album") : null;
    const single = phone.matches;
    const instant = reduced.matches;
    albums.forEach((album, index) => {
      const offset = index - position - (perPage - 1) / 2;
      if (first !== page) {
        const active = index >= first && index < first + perPage;
        album.toggleAttribute("data-preview", !active);
        album.querySelector("summary").tabIndex = active ? 0 : -1;
        if (instant || single) album.hidden = instant ? !active : Math.abs(index - first) > 1;
      }
      if (!instant && !single) album.hidden = Math.abs(offset) > 2.25;
      if (album.hidden) return;
      album.style.setProperty("--offset", offset.toFixed(4));
      if (!single) album.style.setProperty("--level", (clamp(offset / 2 + 0.5) - 0.5).toFixed(4));
    });
    if (page !== first) {
      page = first;
      if (nearby) prepareImages();
      const end = Math.min(first + perPage, albums.length);
      range.textContent = (end === first + 1 ? pad(end) : pad(first + 1) + "–" + pad(end)) + " / " + pad(albums.length);
    }
    if (focused?.hasAttribute("data-preview")) albums[first].querySelector("summary").focus({ preventScroll: true });
  }

  function stopMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  // Two damped stages keep the strip moving through successive scroll events.
  // Only the covers settle to a whole stop. Never snap the document on vertical scroll.
  function glide(now) {
    const stop = Math.round(scrollPosition);
    const tracking = now - lastScroll < 80 && Math.abs(goal - stop) > .005;
    if (!tracking) goal = stop;
    const ease = 1 - Math.exp(-Math.max(0, now - lastFrame) / (tracking ? 38 : settleTime));
    lastFrame = now;
    lead += (goal - lead) * ease;
    const value = lastPosition + (lead - lastPosition) * ease;
    if (!tracking && Math.abs(value - stop) < .0006 && Math.abs(lead - stop) < .0006) {
      frame = 0;
      draw(stop);
      return;
    }
    draw(value);
    frame = requestAnimationFrame(glide);
  }

  function syncPage() {
    if (reader.open || (phone.matches && touch?.dragging)) return;
    const top = section.getBoundingClientRect().top;
    const travel = scrollTravel();
    const at = travel > 0 ? clamp(-top / travel) * lastPage : 0;
    const first = Math.round(at);
    if (phone.matches && !reduced.matches && nearby && page >= 0 && (frame || Math.abs(at - lastPosition) < 2)) {
      // On resuming a partial scroll, follow only the new travel, not the
      // fraction already absorbed by the previous stop.
      goal = limit(goal + at - scrollPosition, Math.min(first, at), Math.max(first, at));
      scrollPosition = at;
      lastScroll = performance.now();
      if (!frame && (lastPosition !== first || Math.abs(goal - first) > .005)) {
        lead = lastPosition;
        lastFrame = lastScroll;
        frame = requestAnimationFrame(glide);
      }
      return;
    }
    stopMotion();
    scrollPosition = at;
    goal = first;
    const entry = 0.55 * clamp(top / Math.max(1, stage.offsetHeight));
    draw(reduced.matches || phone.matches ? first : at - entry, first);
  }

  function goToPage(index, smooth = false) {
    if (!lastPage || index < 0 || index > lastPage) return false;
    const top = window.scrollY + section.getBoundingClientRect().top;
    window.scrollTo({ top: top + scrollTravel() * index / lastPage, behavior: smooth && !reduced.matches ? "smooth" : "instant" });
    syncPage();
    return true;
  }

  function layout() {
    stopMotion();
    touch = null;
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
  reduced.addEventListener("change", layout);

  // The wheel and paired strip pan the page. A phone drag moves just the
  // covers until release, then commits the corresponding scroll position once.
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

  section.addEventListener("touchstart", (event) => {
    const point = event.touches[0];
    if (touch?.dragging) cancelTouch();
    touch = !reader.open && lastPage && event.touches.length === 1
      ? { id: point.identifier, x: point.clientX, y: point.clientY, time: event.timeStamp,
          start: -section.getBoundingClientRect().top,
          pitch: phone.matches ? gallery.clientWidth + parseFloat(getComputedStyle(gallery).getPropertyValue("--pitch-gap"))
            : albums[page + 1].getBoundingClientRect().left - albums[page].getBoundingClientRect().left, page, dragging: false }
      : null;
  }, { passive: true });
  section.addEventListener("touchmove", (event) => {
    if (!touch || event.touches.length !== 1) return;
    const point = event.touches[0];
    const dx = touch.x - point.clientX;
    if (!touch.dragging) {
      const dy = Math.abs(touch.y - point.clientY);
      if (Math.abs(dx) < 8 || Math.abs(dx) <= dy * 1.25) {
        if (phone.matches && dy >= 8) touch = null;
        return;
      }
      touch.dragging = true;
      if (phone.matches) {
        touch.page = destination();
        stopMotion();
        touch.from = lastPosition;
      }
    }
    if (phone.matches) {
      if (!reduced.matches) {
        const to = bound(touch.from + dx / touch.pitch);
        touch.speed = (to - lastPosition) / Math.max(1, event.timeStamp - touch.time);
        touch.time = event.timeStamp;
        draw(to);
      }
    } else panTo(touch.start + dx / Math.max(1, touch.pitch) * scrollTravel() / lastPage);
    if (event.cancelable) event.preventDefault();
  }, { passive: false });
  function cancelTouch() {
    touch = null;
    syncPage();
  }
  section.addEventListener("touchcancel", cancelTouch);
  section.addEventListener("touchend", (event) => {
    const end = event.changedTouches[0];
    if (!touch || touch.id !== end.identifier) return;
    const dx = touch.x - end.clientX;
    const dy = touch.y - end.clientY;
    const gesture = touch;
    touch = null;
    if (gesture.dragging || (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 1.25)) {
      if (event.cancelable) event.preventDefault();
      if (phone.matches && Math.abs(dx) <= 30) return syncPage();
      const advance = Math.abs(dx) > 30 && (phone.matches || page === gesture.page);
      const to = bound(advance ? gesture.page + Math.sign(dx) : page);
      goToPage(to, gesture.dragging && !phone.matches);
      // Carry a flick into the glide without pushing past the selected cover.
      if (frame && gesture.speed && event.timeStamp - gesture.time < 80) {
        const left = to - lastPosition;
        if (left) lead = lastPosition + left * clamp(gesture.speed * settleTime / left);
      }
    }
  }, { passive: false });

  gallery.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (direction && goToPage(destination() + direction)) event.preventDefault();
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

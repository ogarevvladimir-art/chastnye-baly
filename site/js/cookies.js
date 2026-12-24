// Dismiss only for this document. Reloading always creates a fresh notice.
(() => {
  const notice = document.createElement("aside");
  notice.className = "cookie-notice t-text";
  notice.setAttribute("aria-label", "Файлы cookie");
  notice.innerHTML = `
    <p>Мы используем <a href="privacy.html#cookies">файлы cookie</a> для улучшения работы сайта</p>
    <button type="button">Понятно</button>`;
  notice.querySelector("button").onclick = () => notice.remove();
  document.querySelector("main").before(notice);
})();

// Точка входа. Модули без сборки (ES-модули).
// Каждый блок запускается отдельно: ошибка в одном не останавливает остальные. Если входы не запустились — no-motion
// (всё видно). Модули пришли позже страховки (режим «без JS» уже включён) — возвращаем js без анимаций входа.

import { initMotion } from "./motion.js?v=c1bf46445138";
import { initHeader } from "./header.js?v=1410c84ea392";
import { initMenu } from "./menu.js?v=2e24573e41e9";
import { initHF } from "./hf.js?v=4ef78d4e3bac";
import { initBlocks } from "./blocks.js?v=d8f52a217b23";
import { initPortfolio } from "./portfolio.js?v=b8ff1c4ef4d0";

const html = document.documentElement;
window.__ready = true;
if (!html.classList.contains("js")) html.classList.add("js", "no-motion");

const noMotion = (err) => {
  console.error(err);
  html.classList.add("no-motion");
};

for (const init of [initHeader, initMenu, initHF, initBlocks, initPortfolio]) {
  try {
    init();
  } catch (err) {
    console.error(err);
  }
}

try {
  initMotion().catch(noMotion);
} catch (err) {
  noMotion(err);
}

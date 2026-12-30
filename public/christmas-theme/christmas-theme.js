(() => {
  const script = document.currentScript;
  if (!script || document.getElementById("christmas-theme-runtime")) return;
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL("./christmas-theme.css", script.src).href;
  document.head.appendChild(css);

  const KEY = "josa-christmas-decorations";
  let enabled = true;
  try { enabled = localStorage.getItem(KEY) !== "off"; } catch (_) {}
  const root = document.documentElement;
  root.dataset.christmasTheme = enabled ? "on" : "off";

  const layer = document.createElement("div");
  layer.id = "christmas-decor-layer";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = [0,1,2].map((i) => `
    <div class="christmas-tree christmas-tree-${i + 1}">
      <svg viewBox="0 0 120 160" role="presentation">
        <path class="tree-star" d="M60 4l5 12 13 1-10 9 3 13-11-7-11 7 3-13-10-9 13-1z"/>
        <path class="tree-leaf tree-leaf-back" d="M60 24 18 82h24L12 119h96L78 82h24z"/>
        <path class="tree-leaf tree-leaf-front" d="M60 38 31 81h17L25 111h70L72 81h17z"/>
        <path class="tree-trunk" d="M53 111h14v39H53z"/>
        <circle class="tree-light light-a" cx="45" cy="82" r="3"/><circle class="tree-light light-b" cx="73" cy="94" r="3"/>
        <circle class="tree-light light-c" cx="57" cy="58" r="3"/><circle class="tree-light light-d" cx="83" cy="112" r="3"/>
        <circle class="tree-light light-e" cx="35" cy="108" r="3"/><circle class="tree-light light-f" cx="62" cy="128" r="3"/>
      </svg>
    </div>`).join("") + '<div class="christmas-snow" aria-hidden="true"></div>';
  document.body.prepend(layer);

  const snow = layer.querySelector(".christmas-snow");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced) {
    for (let i = 0; i < 26; i++) {
      const flake = document.createElement("i");
      flake.style.setProperty("--snow-x", (i * 37 % 100) + "vw");
      flake.style.setProperty("--snow-delay", ((i * 7) % 19) + "s");
      flake.style.setProperty("--snow-duration", (13 + (i % 9)) + "s");
      flake.style.setProperty("--snow-size", (2 + (i % 4)) + "px");
      snow.appendChild(flake);
    }
  }

  const toggle = document.createElement("button");
  toggle.id = "christmas-theme-toggle";
  toggle.type = "button";
  toggle.setAttribute("aria-label", "Turn Christmas decorations off");
  toggle.setAttribute("aria-pressed", String(enabled));
  toggle.innerHTML = '<span aria-hidden="true">🎄</span><span class="christmas-toggle-label">Christmas: On</span>';
  document.body.appendChild(toggle);
  const sync = () => {
    root.dataset.christmasTheme = enabled ? "on" : "off";
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.setAttribute("aria-label", enabled ? "Turn Christmas decorations off" : "Turn Christmas decorations on");
    toggle.querySelector(".christmas-toggle-label").textContent = enabled ? "Christmas: On" : "Christmas: Off";
    try { localStorage.setItem(KEY, enabled ? "on" : "off"); } catch (_) {}
  };
  toggle.addEventListener("click", () => { enabled = !enabled; sync(); });

  const hat = () => {
    const el = document.createElement("span");
    el.className = "christmas-hat";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<i></i><b></b>';
    return el;
  };
  const decorate = () => {
    document.querySelectorAll('img[alt*="logo" i], img[alt*="avatar" i], img[alt*="profile" i], [class*="logo" i] img, [class*="avatar" i] img, [class*="profile" i] img, [data-testid*="logo" i]').forEach((node) => {
      const target = node.matches("img") ? node.parentElement : node;
      if (!target || target.querySelector(":scope > .christmas-hat")) return;
      if (getComputedStyle(target).position === "static") target.style.position = "relative";
      target.appendChild(hat());
      target.classList.add("christmas-hat-host");
    });
    document.querySelectorAll("h1, h2").forEach((heading) => {
      if (!heading.querySelector(":scope > .christmas-hat-inline")) {
        const el = hat();
        el.classList.add("christmas-hat-inline");
        heading.appendChild(el);
      }
    });
  };
  decorate();
  if ("MutationObserver" in window) {
    const observer = new MutationObserver(() => decorate());
    observer.observe(document.body, { childList: true, subtree: true });
  }
  document.getElementById("christmas-theme-runtime") || script.setAttribute("id", "christmas-theme-runtime");
})();
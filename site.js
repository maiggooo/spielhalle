// Shared by all pages: theme toggle, scroll reveal and saved games.
// Load with <script src="site.js"></script> before the page's own script.
// A page can redefine setTheme(theme, manual) to add its own behaviour (see werwolf.html).

function initTheme() {
  const saved = localStorage.getItem("ms-theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  setTheme(saved || (prefersDark ? "dark" : "light"));
}
function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("ms-theme", theme);
  const label = document.getElementById("themeLabel");
  if (label) label.textContent = theme === "dark" ? "Light" : "Dark";
}
document.getElementById("themeToggle")?.addEventListener("click", () => {
  const cur = document.documentElement.getAttribute("data-theme");
  const next = cur === "dark" ? "light" : "dark";
  const swap = () => setTheme(next, true);
  if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.startViewTransition(swap);
  } else {
    swap();
  }
});

// Fade elements in as they scroll into view. Pages opt in with data-reveal;
// the home page tiles get it automatically.
function initReveal() {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Only hide what starts below the fold, so nothing visible ever blinks out
  const els = [...document.querySelectorAll(".tile, [data-reveal]")]
    .filter(el => el.getBoundingClientRect().top > innerHeight);
  if (!els.length) return;
  let fired = false;
  const show = el => { el.classList.add("in"); io.unobserve(el); };
  const io = new IntersectionObserver(entries => {
    fired = true;
    let batch = 0;
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.style.setProperty("--reveal-delay", (batch++ * 0.07) + "s");
      show(e.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  els.forEach(el => { el.classList.add("reveal"); io.observe(el); });
  // Safety net: if the observer never reports (some embedded views), show everything
  setTimeout(() => { if (!fired) els.forEach(show); }, 1500);
}

initTheme();
// Link zur Datenschutzerklärung ganz unten auf jeder Spielseite
const initLegal = () => document.querySelector(".wrap")?.insertAdjacentHTML("beforeend", '<a class="legal" href="datenschutz.html">Datenschutz</a>');
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { initReveal(); initLegal(); });
else { initReveal(); initLegal(); }

// Spielstand: bleibt beim Neuladen erhalten (nur auf diesem Gerät).
// saveGame/clearGame entfernen den „Fortsetzen“-Knopf, sobald ein neues Spiel läuft oder eins endet.
function saveGame(key, data) {
  document.querySelector(".resume-btn")?.remove();
  try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
}
function loadSaved(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function clearGame(key) {
  document.querySelector(".resume-btn")?.remove();
  localStorage.removeItem(key);
}
// Zeigt oben im Setup „Laufendes Spiel fortsetzen“, wenn ein Spielstand da ist.
function offerResume(key, detail, onResume) {
  const data = loadSaved(key);
  if (!data) return;
  const b = document.createElement("button");
  b.className = "btn primary resume-btn";
  b.style.cssText = "display:flex;width:100%;justify-content:center;margin:0 0 18px;flex-direction:column;gap:2px";
  b.innerHTML = "<span>▶ Laufendes Spiel fortsetzen</span>";
  const small = document.createElement("small");
  small.style.cssText = "font-weight:500;opacity:.8;text-transform:none;letter-spacing:0";
  small.textContent = detail(data);
  b.appendChild(small);
  b.onclick = () => { b.remove(); onResume(data); };
  document.getElementById("screen-setup").prepend(b);
}

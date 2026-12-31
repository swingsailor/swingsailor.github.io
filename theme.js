// Runs before the page is drawn, so the chosen theme never flashes.
(() => {
  const root = document.documentElement, system = matchMedia("(prefers-color-scheme: dark)");
  const get = () => { try { return localStorage.getItem("swing-sailor-theme") || "system"; } catch { return "system"; } };
  let choice = get();
  const apply = () => {
    const dark = choice === "dark" || (choice === "system" && system.matches);
    root.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0d1a2b" : "#faf8f3");
    document.querySelectorAll(".themer").forEach((b) => b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode"));
  };
  window.theme = {
    get choice() { return choice; },
    set(v) { choice = v; try { localStorage.setItem("swing-sailor-theme", v); } catch {} apply(); },
    apply,
  };
  system.addEventListener?.("change", apply);
  addEventListener("storage", (e) => { if (e.key === "swing-sailor-theme") { choice = get(); apply(); } });
  document.addEventListener("DOMContentLoaded", apply);
  document.addEventListener("click", (e) => { if (e.target.closest(".themer")) window.theme.set(root.dataset.theme === "dark" ? "light" : "dark"); });
  apply();
})();

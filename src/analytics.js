// Disabled unless VITE_GOATCOUNTER_ENDPOINT is configured.
const GOATCOUNTER_ENDPOINT = import.meta.env.VITE_GOATCOUNTER_ENDPOINT ?? "";

let ready = false;
let initialized = false;

export function initAnalytics() {
  if (initialized || !GOATCOUNTER_ENDPOINT) return;
  initialized = true;

  window.goatcounter = window.goatcounter || {};

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://gc.zgo.at/count.js";
  script.dataset.goatcounter = GOATCOUNTER_ENDPOINT;
  script.addEventListener("load", () => {
    ready = true;
  }, { once: true });
  document.head.append(script);

  document.addEventListener("click", (event) => {
    const target = event.target.closest?.("[data-track]");
    if (target) track(target.dataset.track);
  });
}

/** Record a named interaction (project open, case study, phase change). */
export function track(name) {
  if (!GOATCOUNTER_ENDPOINT || !ready || !window.goatcounter?.count) return;
  window.goatcounter.count({ path: name, title: name, event: true });
}

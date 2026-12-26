(() => {
  "use strict";
  const root = document.documentElement;
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const scenes = Array.from(document.querySelectorAll("[data-scene]"));
  const nearby = new Set(scenes);
  const control = document.querySelector(".motion-control");
  const header = document.querySelector(".masthead");
  let frame = 0;
  let manuallyPaused = false;
  let enabled = false;

  function clamp(value) {
    return Math.max(0, Math.min(1, value));
  }

  function paint() {
    frame = 0;
    if (!enabled || document.hidden) return;

    const viewport = window.innerHeight;
    const navHeight = header.getBoundingClientRect().height;
    const pageHeight = Math.max(1, root.scrollHeight - viewport);
    const updates = [];

    // Gather layout reads first, then write CSS variables in one pass.
    for (const scene of nearby) {
      const rect = scene.getBoundingClientRect();
      if (scene.dataset.scene === "hero") {
        const travel = Math.max(viewport * .42, rect.height - viewport + navHeight);
        updates.push([scene, "--hero-progress", clamp((navHeight - rect.top) / travel)]);
      } else {
        updates.push([scene, "--scene-progress", clamp((viewport - rect.top) / (viewport + rect.height))]);
      }
    }

    root.style.setProperty("--page-progress", clamp(window.scrollY / pageHeight).toFixed(4));
    for (const [scene, property, progress] of updates) {
      scene.style.setProperty(property, progress.toFixed(4));
    }
  }

  function schedule() {
    if (enabled && !frame && !document.hidden) frame = requestAnimationFrame(paint);
  }

  function applyPreference() {
    enabled = !preference.matches && !manuallyPaused;
    root.classList.toggle("motion-enabled", enabled);
    root.classList.toggle("motionless", !enabled);

    if (control) {
      control.hidden = false;
      control.disabled = preference.matches;
      control.setAttribute("aria-pressed", String(!enabled));
    }

    if (!enabled && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    schedule();
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const {target, isIntersecting} of entries) {
        if (isIntersecting) nearby.add(target);
        else nearby.delete(target);
      }
      schedule();
    }, {rootMargin: "200px 0px"});
    scenes.forEach(scene => observer.observe(scene));
  }

  if (control) control.addEventListener("click", () => {
    manuallyPaused = !manuallyPaused;
    applyPreference();
  });
  if (preference.addEventListener) preference.addEventListener("change", applyPreference);
  else if (preference.addListener) preference.addListener(applyPreference);

  window.addEventListener("scroll", schedule, {passive: true});
  window.addEventListener("resize", schedule, {passive: true});
  document.addEventListener("visibilitychange", schedule);
  applyPreference();
})();

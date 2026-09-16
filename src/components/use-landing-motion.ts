"use client";

import { useEffect, type RefObject } from "react";

/** Native motion: no scroll interception, layout changes or animation runtime. */
export function useLandingMotion(
  root: RefObject<HTMLElement | null>,
  filter: string,
) {
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reveals = element.querySelectorAll<HTMLElement>("[data-reveal]");
    const timeline = element.querySelector<HTMLElement>(".timeline");
    const steps = Array.from(
      element.querySelectorAll<HTMLElement>(".timeline article"),
    );
    let frame = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" },
    );

    const update = () => {
      frame = 0;
      if (!timeline) return;
      const bounds = timeline.getBoundingClientRect();
      const focus = window.innerHeight * 0.66;
      const progress = preference.matches
        ? 1
        : Math.max(0, Math.min(1, (focus - bounds.top) / bounds.height));
      timeline.style.setProperty("--timeline-progress", String(progress));
      let current = -1;
      steps.forEach((step, index) => {
        const passed = step.getBoundingClientRect().top + 12 <= focus;
        step.classList.toggle("is-passed", passed);
        if (passed) current = index;
      });
      steps.forEach((step, index) =>
        step.classList.toggle("is-current", index === current),
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const syncPreference = () => {
      element.classList.toggle("motion-ready", !preference.matches);
      reveals.forEach((node) => {
        if (preference.matches) node.classList.add("is-visible");
        else if (!node.classList.contains("is-visible")) observer.observe(node);
      });
      schedule();
    };
    syncPreference();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    preference.addEventListener("change", syncPreference);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      preference.removeEventListener("change", syncPreference);
      element.classList.remove("motion-ready");
    };
  }, [root, filter]);
}

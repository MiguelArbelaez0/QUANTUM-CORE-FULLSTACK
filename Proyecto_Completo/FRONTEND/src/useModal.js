import { useEffect } from "react";

export function useModal(open, close, busy) {
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const dialog = document.querySelector('[role="dialog"]');
    const selector = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]';
    const focusables = () => [...dialog.querySelectorAll(selector)];
    focusables()[0]?.focus();
    const keydown = (event) => {
      if (event.key === "Escape" && !busy) close();
      if (event.key === "Tab") {
        const elements = focusables();
        if (!elements.length) { event.preventDefault(); return; }
        const first = elements[0], last = elements.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        }
      }
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", keydown);
      previous?.focus();
    };
  }, [open, close, busy]);
}

"use client";

import { useEffect } from "react";

const INTERACTIVE_SELECTOR = [
  "button:not(:disabled):not([aria-disabled='true'])",
  "a[href]:not([aria-disabled='true'])",
  "summary",
  "select:not(:disabled)",
  "input[type='checkbox']:not(:disabled)",
  "input[type='radio']:not(:disabled)",
  "input[type='file']:not(:disabled)",
  "input[type='button']:not(:disabled)",
  "input[type='submit']:not(:disabled)",
  "input[type='reset']:not(:disabled)",
  "input[type='date']:not(:disabled)",
  "input[type='time']:not(:disabled)",
  "input[type='datetime-local']:not(:disabled)",
  "input[type='month']:not(:disabled)",
  "input[type='week']:not(:disabled)",
  "input[type='color']:not(:disabled)",
  "input[type='range']:not(:disabled)",
  "label[for]",
  "label:has(input:is([type='checkbox'],[type='radio'],[type='file']):not(:disabled))",
  "[role='button']:not([aria-disabled='true'])",
  "[role='link']:not([aria-disabled='true'])",
  "[role='tab']:not([aria-disabled='true'])",
  "[role='menuitem']:not([aria-disabled='true'])",
  "[role='menuitemcheckbox']:not([aria-disabled='true'])",
  "[role='menuitemradio']:not([aria-disabled='true'])",
  "[role='checkbox']:not([aria-disabled='true'])",
  "[role='radio']:not([aria-disabled='true'])",
  "[role='switch']:not([aria-disabled='true'])",
  "[role='option']:not([aria-disabled='true'])",
].join(",");

function compactLabel(value: string | null | undefined) {
  const label = value?.replace(/\s+/g, " ").trim() ?? "";
  if (label.length <= 110) return label;
  const beginning = label.slice(0, 107);
  return `${beginning.slice(0, beginning.lastIndexOf(" ") > 60 ? beginning.lastIndexOf(" ") : 107).trimEnd()}…`;
}

function getLabelText(label: HTMLLabelElement) {
  const copy = label.cloneNode(true) as HTMLLabelElement;
  copy.querySelectorAll("input, select, textarea, button").forEach((control) => control.remove());
  return compactLabel(copy.textContent);
}

function getInteractionTitle(element: HTMLElement) {
  const ariaLabel = compactLabel(element.getAttribute("aria-label"));
  if (ariaLabel) return ariaLabel;

  const labelledBy = element.getAttribute("aria-labelledby")?.trim().split(/\s+/);
  if (labelledBy) {
    const label = compactLabel(labelledBy.map((id) => document.getElementById(id)?.textContent).filter(Boolean).join(" "));
    if (label) return label;
  }

  if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement) {
    const label = element.labels?.[0] ? getLabelText(element.labels[0]) : "";
    if (label) return label;
    if (element instanceof HTMLInputElement && element.value) return compactLabel(element.value);
  }

  if (element instanceof HTMLLabelElement) return getLabelText(element);

  const heading = element.querySelector("h1, h2, h3, h4, h5, h6");
  const visibleLabel = compactLabel(heading?.textContent ?? element.textContent);
  if (visibleLabel) return visibleLabel;

  return compactLabel(element.querySelector("img[alt]")?.getAttribute("alt") ?? element.querySelector("svg title")?.textContent);
}

export function InteractionTitles() {
  useEffect(() => {
    const generatedTitles = new WeakMap<HTMLElement, string>();

    function updateTitle(event: Event) {
      if (!(event.target instanceof Element)) return;
      const element = event.target.closest(INTERACTIVE_SELECTOR);
      if (!(element instanceof HTMLElement)) return;

      const generated = generatedTitles.get(element);
      if (element.hasAttribute("title") && (!generated || element.getAttribute("title") !== generated)) return;

      const title = getInteractionTitle(element);
      if (!title) return;
      element.title = title;
      generatedTitles.set(element, title);
    }

    document.addEventListener("pointerover", updateTitle, true);
    document.addEventListener("focusin", updateTitle, true);
    return () => {
      document.removeEventListener("pointerover", updateTitle, true);
      document.removeEventListener("focusin", updateTitle, true);
    };
  }, []);

  return null;
}

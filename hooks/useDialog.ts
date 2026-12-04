'use client';

// Focus management for modals: on open, capture the trigger and focus the
// first control; trap Tab / Shift+Tab inside the dialog while it is open; on
// close, return focus to the trigger. One shared implementation for every
// dialog so they behave identically.

import { useEffect, useRef } from 'react';

const FOCUSABLE =
  'button:not([tabindex="-1"]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableControls(dialog: HTMLElement): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true'
  );
}

export function useDialog(open: boolean) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const first = focusableControls(dialog)[0];
    (first ?? dialog).focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = focusableControls(dialog);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const inside = active != null && dialog.contains(active);
      if (e.shiftKey) {
        if (!inside || active === firstItem) {
          e.preventDefault();
          lastItem.focus();
        }
      } else {
        if (!inside || active === lastItem) {
          e.preventDefault();
          firstItem.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (trigger && document.contains(trigger)) trigger.focus();
    };
  }, [open]);

  return dialogRef;
}

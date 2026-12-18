"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

export function Dialog({
  label,
  onClose,
  children,
  top = false,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  top?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-initial-focus]")?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className={top ? "modal modal-search" : "modal"}
    >
      {children}
    </dialog>
  );
}

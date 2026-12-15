"use client";

import { useEffect, type ReactNode } from "react";
import { CloseIcon } from "./Icons";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-ink/30 p-4 backdrop-blur-[2px]" onClick={onClose} role="dialog" aria-modal aria-label={title}>
      <div
        className="glass-panel animate-pop-in relative max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-[2rem] p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-ink">{title}</h2>
          <button onClick={onClose} className="btn-chunky btn-soft h-11 w-11 shrink-0" aria-label="Close">
            <CloseIcon size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

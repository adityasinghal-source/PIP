"use client";

import { useState } from "react";
import { useGame } from "@/store/game-store";
import { useProgress, type Settings } from "@/store/progress-store";
import { Modal } from "../ui/Modal";

function Toggle({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
      className="flex w-full items-center justify-between gap-4 rounded-2xl bg-white/70 p-3 text-left"
    >
      <span>
        <span className="block font-display text-base font-bold text-ink">{label}</span>
        <span className="block text-sm font-semibold text-ink/60">{detail}</span>
      </span>
      <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${value ? "bg-mint" : "bg-ink/20"}`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${value ? "left-7" : "left-1"}`} />
      </span>
    </button>
  );
}

export function SettingsPanel() {
  const close = useGame((s) => s.setModal);
  const settings = useProgress((s) => s.settings);
  const update = useProgress((s) => s.updateSettings);
  const reset = useProgress((s) => s.resetProgress);
  const [confirming, setConfirming] = useState(false);
  const set = (k: keyof Settings) => (v: boolean) => update({ [k]: v });

  return (
    <Modal title="Settings" onClose={() => close(null)}>
      <div className="flex flex-col gap-3">
        <Toggle label="Sound effects" detail="Little bleeps and bloops." value={settings.sound} onChange={set("sound")} />
        <Toggle
          label="High quality"
          detail="Soft shadows and sharper rendering. Turn off on slower phones."
          value={settings.highQuality}
          onChange={set("highQuality")}
        />
        <Toggle label="Path guides" detail="Show dots on tiles Pip can reach." value={settings.showGuides} onChange={set("showGuides")} />
        <button
          onClick={() => {
            if (confirming) {
              reset();
              setConfirming(false);
            } else setConfirming(true);
          }}
          className={`btn-chunky mt-2 h-12 w-full text-base ${confirming ? "bg-rose text-white shadow-[0_4px_0_#d94c70]" : "btn-soft"}`}
        >
          {confirming ? "Tap again to erase all progress" : "Reset progress"}
        </button>
      </div>
    </Modal>
  );
}

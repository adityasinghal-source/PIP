"use client";

import dynamic from "next/dynamic";
import { PipBadge } from "./ui/PipBadge";

function LoadingScreen() {
  return (
    <main className="fixed inset-0 grid place-items-center bg-gradient-to-b from-[#9fdcf7] via-[#d9f1f7] to-[#fff0d9]">
      <div className="flex flex-col items-center gap-5">
        <div className="animate-float">
          <PipBadge size={88} />
        </div>
        <p className="font-display text-lg font-semibold text-ink/70">Loading Pocket Worlds…</p>
      </div>
    </main>
  );
}

// The game is entirely client-side (WebGL, localStorage), so skip SSR for it.
const GameApp = dynamic(() => import("./GameApp"), { ssr: false, loading: LoadingScreen });

export default function ClientApp() {
  return <GameApp />;
}

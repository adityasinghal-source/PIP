"use client";

import { useEffect } from "react";
import { LEVEL_ORDER } from "@/game/levels";
import { useKeyboardControls } from "@/hooks/useKeyboardControls";
import { useGame } from "@/store/game-store";
import { useProgress } from "@/store/progress-store";
import { setSoundEnabled } from "@/utils/sfx";
import GameCanvas from "./game/GameCanvas";
import { PALETTES } from "./game/palette";
import { CompletionScreen } from "./hud/CompletionScreen";
import { FailScreen } from "./hud/FailScreen";
import { GameHUD } from "./hud/GameHUD";
import { ArchitectWorkshop } from "./menus/ArchitectWorkshop";
import { HomeScreen } from "./menus/HomeScreen";
import { HowToPlay } from "./menus/HowToPlay";
import { SettingsPanel } from "./menus/SettingsPanel";
import { WorldSelect } from "./menus/WorldSelect";

/** Top-level screen router. The 3D canvas stays mounted underneath every screen. */
export default function GameApp() {
  const screen = useGame((s) => s.screen);
  const modal = useGame((s) => s.modal);
  const level = useGame((s) => s.level);
  const loadError = useGame((s) => s.loadError);
  const sound = useProgress((s) => s.settings.sound);

  useEffect(() => setSoundEnabled(sound), [sound]);

  // Development-only handle for debugging and automated play-testing in the browser.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") (window as unknown as { __pip?: typeof useGame }).__pip = useGame;
  }, []);

  // Give the home screen a living island to look at.
  useEffect(() => {
    if (!useGame.getState().level) useGame.getState().startLevel(LEVEL_ORDER[0], { preview: true });
  }, []);

  useKeyboardControls(screen === "playing");

  const sky = PALETTES[level?.theme ?? "garden"].sky;

  return (
    <main className="fixed inset-0 overflow-hidden">
      <div
        className="absolute inset-0 transition-[background] duration-700"
        style={{ background: `linear-gradient(180deg, ${sky[0]} 0%, ${sky[1]} 55%, ${sky[2]} 100%)` }}
      />
      <GameCanvas />

      {screen === "home" && <HomeScreen />}
      {screen === "worlds" && <WorldSelect />}
      {screen === "workshop" && <ArchitectWorkshop />}
      {screen === "playing" && !loadError && (
        <>
          <GameHUD />
          <CompletionScreen />
          <FailScreen />
        </>
      )}
      {screen === "playing" && loadError && (
        <div className="absolute inset-0 grid place-items-center p-6">
          <div className="glass-panel max-w-sm rounded-3xl p-6 text-center">
            <p className="font-display text-xl font-bold text-ink">This island didn&apos;t load</p>
            <p className="mt-2 text-sm text-ink/60">{loadError}</p>
            <button onClick={() => useGame.getState().setScreen("worlds")} className="btn-chunky btn-primary mt-4 h-12 w-full">
              Back to worlds
            </button>
          </div>
        </div>
      )}

      {modal === "howto" && <HowToPlay />}
      {modal === "settings" && <SettingsPanel />}
    </main>
  );
}

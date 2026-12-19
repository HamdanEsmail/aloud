import { useSyncExternalStore, type ComponentType } from "react";
import { Roughness } from "../src/components/Pen";
import { clock } from "./clock";
import type { SceneProps } from "./lib";
import { Caption } from "./parts";
import { Notes, Outro } from "./scenes/Closing";
import { Exam } from "./scenes/Exam";
import { Hook, Pick, Title } from "./scenes/Opening";
import { Trust } from "./scenes/Trust";
import { SCENES, type SceneId } from "./timeline";

const PLAYERS: Record<SceneId, ComponentType<SceneProps>> = {
  hook: Hook,
  title: Title,
  pick: Pick,
  exam: Exam,
  trust: Trust,
  notes: Notes,
  outro: Outro,
};

/** The reel, redrawn every time the clock is set. */
export function Player() {
  const t = useSyncExternalStore(clock.subscribe, clock.get);
  return <Reel t={t} />;
}

/** The whole video at one moment: whichever scene is on, plus its caption. */
export function Reel({ t }: { t: number }) {
  return (
    <div className="stage">
      <Roughness />
      {SCENES.map((scene) => {
        if (t < scene.start || t >= scene.end) return null;
        const Player = PLAYERS[scene.id];
        return <Player key={scene.id} t={t - scene.start} len={scene.end - scene.start} />;
      })}
      <Caption t={t} />
    </div>
  );
}

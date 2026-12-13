import type { ComponentType } from "react";
import ArenaScene from "./ArenaScene";
import AuroraScene from "./AuroraScene";
import DuskScene from "./DuskScene";
import LagoonScene from "./LagoonScene";
import LavaScene from "./LavaScene";
import MeadowScene from "./MeadowScene";
import SpotlightScene from "./SpotlightScene";
import SunsetStripScene from "./SunsetStripScene";

/** Each Premium banner's scene (BANNER_SCENES), a layer more at each tier from II. */
export const BANNER_SCENE_ART: Record<string, ComponentType<{ layers: number }>> = {
  "band-lava": LavaScene,
  "band-dusk": DuskScene,
  "band-lagoon": LagoonScene,
  "band-meadow": MeadowScene,
  sunset: SunsetStripScene,
  arena: ArenaScene,
  spotlight: SpotlightScene,
  aurora: AuroraScene,
};

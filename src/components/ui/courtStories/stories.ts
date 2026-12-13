import type { ComponentType } from "react";
import type { CourtStory } from "@/domain/progression/premiumCosmetics";
import AllStarStory from "./AllStarStory";
import BlacktopStory from "./BlacktopStory";
import FinalsStory from "./FinalsStory";
import GoldRushStory from "./GoldRushStory";
import HallOfFameStory from "./HallOfFameStory";
import HeatCheckStory from "./HeatCheckStory";
import MarbleStory from "./MarbleStory";
import MidnightStory from "./MidnightStory";
import RingSeasonStory from "./RingSeasonStory";
import RuckerStory from "./RuckerStory";
import TeamUsaStory from "./TeamUsaStory";
import ThemeParkStory from "./ThemeParkStory";
import type { Acts } from "./storyKit";

/** Each Premium court's story (Court.story), told an act at a time from tier III. */
export const STORIES: Record<CourtStory, ComponentType<{ acts: Acts }>> = {
  "heat-check": HeatCheckStory,
  gold: GoldRushStory,
  usa: TeamUsaStory,
  marble: MarbleStory,
  "theme-park": ThemeParkStory,
  "all-star": AllStarStory,
  midnight: MidnightStory,
  "ring-season": RingSeasonStory,
  finals: FinalsStory,
  rucker: RuckerStory,
  blacktop: BlacktopStory,
  "hall-of-fame": HallOfFameStory,
};

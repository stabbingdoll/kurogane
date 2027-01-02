/**
 * Universal Default UI Styler Configuration (Committed to Git & Deployed to All Users).
 *
 * Baked from Kurogane UI Effects Studio — Revision #8 (2027-01-01T23:44:54.562Z).
 */
import type { Profile2EffectsState } from '../engine/profile2EffectsStore';
import type { PrototypeCardTuning } from '../engine/auraEssencePrototype';

export const UI_STYLE_DEFAULTS_REVISION = 8;

export const BAKED_UI_EFFECTS_STATE: Partial<Profile2EffectsState> | null = {
  "glow": {
    "dark": {
      "global": {
        "enabled": false,
        "variant": "default",
        "glow": false,
        "blur": 0,
        "inactiveZone": 0.01,
        "proximity": 64,
        "spread": 40,
        "movementDuration": 0.1,
        "borderWidth": 2,
        "color1": "#fffff5",
        "color2": "#ffda9f",
        "color3": "#ffaa81",
        "color4": "#ffb47a"
      },
      "boxes": {
        "stage-1": {
          "label": "Stage I · Foundation",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "stage-2": {
          "label": "Stage II · Fluency",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "stage-3": {
          "label": "Stage III · Narrative",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "stage-4": {
          "label": "Stage IV · Mastery",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "stage-5": {
          "label": "Stage V · Bishoujo Frontier",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "top-banner": {
          "label": "Neon Top Banner",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mastery-rank": {
          "label": "Mastery Rank",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "stat-seen": {
          "label": "Kanji Seen / Acq",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "stat-lexicon": {
          "label": "Lexicon & Auras",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "stat-kiwami": {
          "label": "Kiwami Seals",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "stage-deck": {
          "label": "Main Stage Panel",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode-1": {
          "label": "Mode 1 · Meaning",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "btn-start-mode1": {
          "label": "Start Mode 1 Button",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-kanji-monolith": {
          "label": "Mode 1 · Kanji Card",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-choices-panel": {
          "label": "Mode 1 · Choices Panel",
          "tuning": {
            "enabled": true,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-choice-btn": {
          "label": "Mode 1 · Meaning Button",
          "tuning": {
            "enabled": true,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-hints-card": {
          "label": "Mode 1 · Hints Card",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-hint-btn": {
          "label": "Mode 1 · Hint Button",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-skip-btn": {
          "label": "Mode 1 · Skip Button",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-idk-btn": {
          "label": "Mode 1 · I Don't Know",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "specialized-banner": {
          "label": "Specialized Lesson",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-result-card": {
          "label": "Mode 1 · Result Card",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-example-word": {
          "label": "Mode 1 · Example Word",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode-2": {
          "label": "Mode 2.0 · Living Context",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode-25": {
          "label": "Mode 2.5 · Reverse Match",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "btn-play-mode25": {
          "label": "Play Mode 2.5 Button",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "btn-worlds": {
          "label": "Worlds Button",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "btn-play-mode2": {
          "label": "Play Mode 2.0 Button",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode-3": {
          "label": "Mode 3 · Kiwami Trial",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "btn-start-specialized": {
          "label": "Start Specialized Button",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "airi-shop-sense_map": {
          "label": "Hint · Sense Map",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 0.1,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        }
      }
    },
    "light": {
      "global": {
        "enabled": false,
        "variant": "default",
        "glow": false,
        "blur": 0,
        "inactiveZone": 0.5,
        "proximity": 72,
        "spread": 44,
        "movementDuration": 1.2,
        "borderWidth": 2,
        "color1": "#6366f1",
        "color2": "#e11d48",
        "color3": "#0284c7",
        "color4": "#d97706"
      },
      "boxes": {
        "mode1-kanji-monolith": {
          "label": "Mode 1 · Kanji Card",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.5,
            "proximity": 72,
            "spread": 44,
            "movementDuration": 1.2,
            "borderWidth": 2,
            "color1": "#6366f1",
            "color2": "#e11d48",
            "color3": "#0284c7",
            "color4": "#d97706"
          }
        },
        "stage-1": {
          "label": "Stage I · Foundation",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fe7ca3",
            "color2": "#ff9d2e",
            "color3": "#58fea0",
            "color4": "#6842ff"
          }
        },
        "stage-2": {
          "label": "Stage II · Fluency",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fe7ca3",
            "color2": "#ff9d2e",
            "color3": "#58fea0",
            "color4": "#6842ff"
          }
        },
        "stage-3": {
          "label": "Stage III · Narrative",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fe7ca3",
            "color2": "#ff9d2e",
            "color3": "#58fea0",
            "color4": "#6842ff"
          }
        },
        "stage-4": {
          "label": "Stage IV · Mastery",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fe7ca3",
            "color2": "#ff9d2e",
            "color3": "#58fea0",
            "color4": "#6842ff"
          }
        },
        "stage-5": {
          "label": "Stage V · Bishoujo Frontier",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fe7ca3",
            "color2": "#ff9d2e",
            "color3": "#58fea0",
            "color4": "#6842ff"
          }
        },
        "mode1-choice-btn": {
          "label": "Mode 1 · Meaning Button",
          "tuning": {
            "enabled": true,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.5,
            "proximity": 72,
            "spread": 44,
            "movementDuration": 1.2,
            "borderWidth": 2,
            "color1": "#6366f1",
            "color2": "#e11d48",
            "color3": "#0284c7",
            "color4": "#d97706"
          }
        },
        "mode1-choices-panel": {
          "label": "Mode 1 · Choices Panel",
          "tuning": {
            "enabled": true,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-hints-card": {
          "label": "Mode 1 · Hints Card",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "btn-start-mode1": {
          "label": "Start Mode 1 Button",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.5,
            "proximity": 72,
            "spread": 44,
            "movementDuration": 1.2,
            "borderWidth": 2,
            "color1": "#6366f1",
            "color2": "#e11d48",
            "color3": "#0284c7",
            "color4": "#d97706"
          }
        },
        "mode-1": {
          "label": "Mode 1 · Meaning",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "stat-kiwami": {
          "label": "Kiwami Seals",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#ffef85",
            "color2": "#ffe27a",
            "color3": "#ffd952",
            "color4": "#ffc342"
          }
        },
        "stat-lexicon": {
          "label": "Lexicon & Auras",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#86c0fe",
            "color2": "#86c0fe",
            "color3": "#86c0fe",
            "color4": "#86c0fe"
          }
        },
        "top-banner": {
          "label": "Neon Top Banner",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 42,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#22c8ff",
            "color2": "#0284c7",
            "color3": "#ff2742",
            "color4": "#0ea5e9"
          }
        },
        "stat-seen": {
          "label": "Kanji Seen / Acq",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#86feba",
            "color2": "#86feba",
            "color3": "#86feba",
            "color4": "#86feba"
          }
        },
        "specialized-banner": {
          "label": "Specialized Lesson",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "stage-deck": {
          "label": "Main Stage Panel",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.5,
            "proximity": 72,
            "spread": 44,
            "movementDuration": 1.2,
            "borderWidth": 2,
            "color1": "#000000",
            "color2": "#000000",
            "color3": "#000000",
            "color4": "#000000"
          }
        },
        "mode-2": {
          "label": "Mode 2.0 · Living Context",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode-25": {
          "label": "Mode 2.5 · Reverse Match",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode-3": {
          "label": "Mode 3 · Kiwami Trial",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mastery-rank": {
          "label": "Mastery Rank",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fe7ca3",
            "color2": "#ff9d2e",
            "color3": "#58fea0",
            "color4": "#6842ff"
          }
        },
        "mode1-hint-btn": {
          "label": "Mode 1 · Hint Button",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        },
        "mode1-skip-btn": {
          "label": "Mode 1 · Skip Button",
          "tuning": {
            "enabled": false,
            "variant": "default",
            "glow": false,
            "blur": 0,
            "inactiveZone": 0.01,
            "proximity": 64,
            "spread": 40,
            "movementDuration": 1.4,
            "borderWidth": 2,
            "color1": "#fffff5",
            "color2": "#ffda9f",
            "color3": "#ffaa81",
            "color4": "#ffb47a"
          }
        }
      }
    }
  },
  "flame": {
    "dark": {
      "enabled": true,
      "buttonBg": "#050505",
      "textColor": "#fafafa",
      "coreColor": "#fffff5",
      "midColor": "#ffaa81",
      "outerColor": "#ffda9f",
      "edgeBleedColor": "#ff8830",
      "coreSize": 121,
      "haloWidth": 212,
      "haloHeight": 103,
      "innerOpacity": 1,
      "edgeOpacity": 1.35,
      "blurPx": 5,
      "fadeDurationMs": 440
    },
    "light": {
      "enabled": true,
      "buttonBg": "#ffffff",
      "textColor": "#0f172a",
      "coreColor": "#1e1b4b",
      "midColor": "#6366f1",
      "outerColor": "#f43f5e",
      "edgeBleedColor": "#4f46e5",
      "coreSize": 124,
      "haloWidth": 208,
      "haloHeight": 106,
      "innerOpacity": 0.34,
      "edgeOpacity": 0.72,
      "blurPx": 10,
      "fadeDurationMs": 220
    },
    "boxes": {
      "dark": {
        "mode1-kanji-monolith": {
          "label": "Mode 1 · Kanji Card",
          "tuning": {
            "enabled": true,
            "buttonBg": "#050505",
            "textColor": "#fafafa",
            "coreColor": "#fffff5",
            "midColor": "#ffaa81",
            "outerColor": "#ffda9f",
            "edgeBleedColor": "#ff8830",
            "coreSize": 121,
            "haloWidth": 204,
            "haloHeight": 103,
            "innerOpacity": 1,
            "edgeOpacity": 1,
            "blurPx": 5,
            "fadeDurationMs": 220
          }
        },
        "mode1-choice-btn": {
          "label": "Mode 1 · Meaning Button",
          "tuning": {
            "enabled": true,
            "buttonBg": "#050505",
            "textColor": "#fafafa",
            "coreColor": "#fffff5",
            "midColor": "#ffaa81",
            "outerColor": "#ffda9f",
            "edgeBleedColor": "#ff8830",
            "coreSize": 130,
            "haloWidth": 232,
            "haloHeight": 103,
            "innerOpacity": 1,
            "edgeOpacity": 1,
            "blurPx": 5,
            "fadeDurationMs": 340
          }
        },
        "airi-shop-sense_map": {
          "label": "Hint · Sense Map",
          "tuning": {
            "enabled": false,
            "buttonBg": "#050505",
            "textColor": "#ffffff",
            "coreColor": "#ffffff",
            "midColor": "#e4e4e7",
            "outerColor": "#a1a1aa",
            "edgeBleedColor": "#d4d4d8",
            "coreSize": 121,
            "haloWidth": 204,
            "haloHeight": 103,
            "innerOpacity": 0.9,
            "edgeOpacity": 0.8,
            "blurPx": 6,
            "fadeDurationMs": 220
          }
        },
        "airi-shop-word_sound": {
          "label": "Hint · Word Link",
          "tuning": {
            "enabled": false,
            "buttonBg": "#050505",
            "textColor": "#ffffff",
            "coreColor": "#ffffff",
            "midColor": "#e4e4e7",
            "outerColor": "#a1a1aa",
            "edgeBleedColor": "#d4d4d8",
            "coreSize": 121,
            "haloWidth": 204,
            "haloHeight": 103,
            "innerOpacity": 0.9,
            "edgeOpacity": 0.8,
            "blurPx": 6,
            "fadeDurationMs": 220
          }
        },
        "airi-shop-rule_out": {
          "label": "Hint · Cut 2",
          "tuning": {
            "enabled": false,
            "buttonBg": "#050505",
            "textColor": "#ffffff",
            "coreColor": "#ffffff",
            "midColor": "#e4e4e7",
            "outerColor": "#a1a1aa",
            "edgeBleedColor": "#d4d4d8",
            "coreSize": 121,
            "haloWidth": 204,
            "haloHeight": 103,
            "innerOpacity": 0.9,
            "edgeOpacity": 0.8,
            "blurPx": 6,
            "fadeDurationMs": 220
          }
        },
        "airi-shop-scene_clue": {
          "label": "Hint · Scene Clue",
          "tuning": {
            "enabled": false,
            "buttonBg": "#050505",
            "textColor": "#ffffff",
            "coreColor": "#ffffff",
            "midColor": "#e4e4e7",
            "outerColor": "#a1a1aa",
            "edgeBleedColor": "#d4d4d8",
            "coreSize": 121,
            "haloWidth": 204,
            "haloHeight": 103,
            "innerOpacity": 0.9,
            "edgeOpacity": 0.8,
            "blurPx": 6,
            "fadeDurationMs": 220
          }
        }
      },
      "light": {
        "mode1-choice-btn": {
          "label": "Mode 1 · Meaning Button",
          "tuning": {
            "enabled": true,
            "buttonBg": "#050505",
            "textColor": "#fafafa",
            "coreColor": "#fffff5",
            "midColor": "#ffaa81",
            "outerColor": "#ffda9f",
            "edgeBleedColor": "#ff8830",
            "coreSize": 121,
            "haloWidth": 204,
            "haloHeight": 103,
            "innerOpacity": 1,
            "edgeOpacity": 1,
            "blurPx": 5,
            "fadeDurationMs": 220
          }
        },
        "btn-start-mode1": {
          "label": "Start Mode 1 Button",
          "tuning": {
            "enabled": true,
            "buttonBg": "#050505",
            "textColor": "#fafafa",
            "coreColor": "#fffff5",
            "midColor": "#ffaa81",
            "outerColor": "#ffda9f",
            "edgeBleedColor": "#ff8830",
            "coreSize": 121,
            "haloWidth": 204,
            "haloHeight": 103,
            "innerOpacity": 1,
            "edgeOpacity": 1,
            "blurPx": 5,
            "fadeDurationMs": 220
          }
        },
        "btn-play-mode2": {
          "label": "Play Mode 2.0 Button",
          "tuning": {
            "enabled": true,
            "buttonBg": "#ffffff",
            "textColor": "#0f172a",
            "coreColor": "#1e1b4b",
            "midColor": "#6366f1",
            "outerColor": "#f43f5e",
            "edgeBleedColor": "#4f46e5",
            "coreSize": 124,
            "haloWidth": 208,
            "haloHeight": 106,
            "innerOpacity": 0.34,
            "edgeOpacity": 0.72,
            "blurPx": 10,
            "fadeDurationMs": 220
          }
        },
        "stage-deck": {
          "label": "Main Stage Panel",
          "tuning": {
            "enabled": true,
            "buttonBg": "#ffffff",
            "textColor": "#0f172a",
            "coreColor": "#1e1b4b",
            "midColor": "#6366f1",
            "outerColor": "#f43f5e",
            "edgeBleedColor": "#4f46e5",
            "coreSize": 124,
            "haloWidth": 208,
            "haloHeight": 106,
            "innerOpacity": 0.34,
            "edgeOpacity": 0.72,
            "blurPx": 10,
            "fadeDurationMs": 220
          }
        }
      }
    }
  },
  "spotlight": {
    "dark": {
      "global": {
        "enabled": false,
        "alwaysLit": false,
        "preset": "blue",
        "baseHue": 220,
        "hueSpread": 28,
        "saturation": 100,
        "lightness": 62,
        "spotlightSize": 380,
        "borderWidth": 2,
        "borderSpotOpacity": 1,
        "borderLightOpacity": 0.72,
        "bgSpotOpacity": 0.16,
        "outerOpacity": 0.65,
        "fadeOutMs": 220
      },
      "boxes": {
        "mode1-kanji-monolith": {
          "label": "Mode 1 · Kanji Card",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "blue",
            "baseHue": 220,
            "hueSpread": 28,
            "saturation": 100,
            "lightness": 62,
            "spotlightSize": 280,
            "borderWidth": 2,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 460
          }
        },
        "airi-shop-sense_map": {
          "label": "Hint · Sense Map",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "blue",
            "baseHue": 220,
            "hueSpread": 28,
            "saturation": 100,
            "lightness": 62,
            "spotlightSize": 340,
            "borderWidth": 3,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 400
          }
        },
        "airi-shop-word_sound": {
          "label": "Hint · Word Link",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "blue",
            "baseHue": 220,
            "hueSpread": 28,
            "saturation": 100,
            "lightness": 62,
            "spotlightSize": 340,
            "borderWidth": 3,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 400
          }
        },
        "airi-shop-rule_out": {
          "label": "Hint · Cut 2",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "blue",
            "baseHue": 220,
            "hueSpread": 28,
            "saturation": 100,
            "lightness": 62,
            "spotlightSize": 340,
            "borderWidth": 3,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 400
          }
        },
        "airi-shop-scene_clue": {
          "label": "Hint · Scene Clue",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "blue",
            "baseHue": 220,
            "hueSpread": 28,
            "saturation": 100,
            "lightness": 62,
            "spotlightSize": 340,
            "borderWidth": 3,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 400
          }
        },
        "stage-1": {
          "label": "Stage I · Awakening",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "red",
            "baseHue": 0,
            "hueSpread": 20,
            "saturation": 100,
            "lightness": 58,
            "spotlightSize": 380,
            "borderWidth": 6,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 220
          }
        },
        "stage-2": {
          "label": "Stage II · Living Pulse",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "red",
            "baseHue": 0,
            "hueSpread": 20,
            "saturation": 100,
            "lightness": 58,
            "spotlightSize": 380,
            "borderWidth": 6,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 220
          }
        },
        "stage-3": {
          "label": "Stage III · Civic & Story",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "red",
            "baseHue": 0,
            "hueSpread": 20,
            "saturation": 100,
            "lightness": 58,
            "spotlightSize": 380,
            "borderWidth": 6,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 220
          }
        },
        "stage-4": {
          "label": "Stage IV · Deep Media",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "red",
            "baseHue": 0,
            "hueSpread": 20,
            "saturation": 100,
            "lightness": 58,
            "spotlightSize": 380,
            "borderWidth": 6,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 220
          }
        },
        "stage-5": {
          "label": "Stage V · Discourse & Lore",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "red",
            "baseHue": 0,
            "hueSpread": 20,
            "saturation": 100,
            "lightness": 58,
            "spotlightSize": 380,
            "borderWidth": 6,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 220
          }
        },
        "stage-6": {
          "label": "Stage VI · Jōyō Apex",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "red",
            "baseHue": 0,
            "hueSpread": 20,
            "saturation": 100,
            "lightness": 58,
            "spotlightSize": 380,
            "borderWidth": 6,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 220
          }
        },
        "stage-7": {
          "label": "★ Frontier · Bonus",
          "tuning": {
            "enabled": true,
            "alwaysLit": false,
            "preset": "red",
            "baseHue": 0,
            "hueSpread": 20,
            "saturation": 100,
            "lightness": 58,
            "spotlightSize": 380,
            "borderWidth": 6,
            "borderSpotOpacity": 1,
            "borderLightOpacity": 0.72,
            "bgSpotOpacity": 0.16,
            "outerOpacity": 0.65,
            "fadeOutMs": 220
          }
        }
      }
    },
    "light": {
      "global": {
        "enabled": false,
        "alwaysLit": false,
        "preset": "blue",
        "baseHue": 220,
        "hueSpread": 180,
        "saturation": 95,
        "lightness": 52,
        "spotlightSize": 220,
        "borderWidth": 2,
        "borderSpotOpacity": 0.95,
        "borderLightOpacity": 0.5,
        "bgSpotOpacity": 0.14,
        "outerOpacity": 0.45,
        "fadeOutMs": 220
      },
      "boxes": {}
    }
  },
  "shader": {
    "dark": {
      "zoom": 1.75,
      "cellSize": 0.22,
      "speed": 2.1,
      "brightness": 0.75,
      "lineWidth": 0.004,
      "chromaSplit": 0.07,
      "colorR": 2,
      "colorG": 2,
      "colorB": 2,
      "contrast": 0.6,
      "opacity": 1,
      "durationMs": 3700,
      "continuousLoop": false,
      "blendMode": "normal"
    },
    "light": {
      "zoom": 1.75,
      "cellSize": 0.22,
      "speed": 2.1,
      "brightness": 0.75,
      "lineWidth": 0.004,
      "chromaSplit": 0.07,
      "colorR": 2,
      "colorG": 2,
      "colorB": 2,
      "contrast": 0.6,
      "opacity": 1,
      "durationMs": 3700,
      "continuousLoop": false,
      "blendMode": "normal"
    }
  },
  "lumen": {
    "alwaysAnimate": true,
    "speed": 5.4,
    "opacity": 1,
    "intensity": 2.5,
    "coronaStrength": 0.75,
    "aaScale": 3,
    "sharpness": 0.65,
    "sealScale": 1.2,
    "balanceScale": 1.5,
    "priceScale": 1.75,
    "priceRestraint": 0,
    "hoverBoost": false,
    "showRingOverlays": true
  },
  "neon": {
    "word": "黒鉄",
    "label": "kurogane",
    "caption": "forged",
    "kicker": "鉄 / kurogane-os",
    "durationMs": 3200,
    "density": 1,
    "heightPx": 290,
    "loop": true,
    "hud": true,
    "interactive": true,
    "cycleLearned": true,
    "palettes": {
      "dark": {
        "background": "#040306",
        "glow": "#22c8ff",
        "core": "#cdf6ff",
        "accent": "#ff2742",
        "haze": "#5c0820"
      },
      "light": {
        "background": "#ffffff",
        "glow": "#1d4ed8",
        "core": "#09090b",
        "accent": "#e11d48",
        "haze": "#e0e7ff"
      }
    }
  },
  "customPresets": {
    "glow": [
      {
        "id": "glow_1797801429795_o0r1",
        "name": "Glow 1",
        "dot": "#fe90d7",
        "params": {
          "enabled": true,
          "variant": "default",
          "glow": false,
          "blur": 0,
          "inactiveZone": 0.01,
          "proximity": 64,
          "spread": 40,
          "movementDuration": 1.4,
          "borderWidth": 2,
          "color1": "#fe90d7",
          "color2": "#ffc02e",
          "color3": "#86fed0",
          "color4": "#675dfe"
        }
      },
      {
        "id": "glow_1797801640069_9zi0",
        "name": "Glow 2",
        "dot": "#fe7ca3",
        "params": {
          "enabled": true,
          "variant": "default",
          "glow": false,
          "blur": 0,
          "inactiveZone": 0.01,
          "proximity": 64,
          "spread": 40,
          "movementDuration": 1.4,
          "borderWidth": 2,
          "color1": "#fe7ca3",
          "color2": "#ff9d2e",
          "color3": "#58fea0",
          "color4": "#6842ff"
        }
      },
      {
        "id": "glow_1797802011712_iisw",
        "name": "Glow 3",
        "dot": "#86feba",
        "params": {
          "enabled": true,
          "variant": "default",
          "glow": false,
          "blur": 0,
          "inactiveZone": 0.01,
          "proximity": 64,
          "spread": 40,
          "movementDuration": 1.4,
          "borderWidth": 2,
          "color1": "#86feba",
          "color2": "#86feba",
          "color3": "#86feba",
          "color4": "#86feba"
        }
      },
      {
        "id": "glow_1797802217156_skhy",
        "name": "Glow 4",
        "dot": "#ffe852",
        "params": {
          "enabled": true,
          "variant": "default",
          "glow": false,
          "blur": 0,
          "inactiveZone": 0.01,
          "proximity": 64,
          "spread": 40,
          "movementDuration": 1.4,
          "borderWidth": 2,
          "color1": "#ffe852",
          "color2": "#ffe852",
          "color3": "#ffe852",
          "color4": "#ffe852"
        }
      },
      {
        "id": "glow_1797802223468_vg2s",
        "name": "Glow 5",
        "dot": "#86c0fe",
        "params": {
          "enabled": true,
          "variant": "default",
          "glow": false,
          "blur": 0,
          "inactiveZone": 0.01,
          "proximity": 64,
          "spread": 40,
          "movementDuration": 1.4,
          "borderWidth": 2,
          "color1": "#86c0fe",
          "color2": "#86c0fe",
          "color3": "#86c0fe",
          "color4": "#86c0fe"
        }
      },
      {
        "id": "glow_1797802226798_au75",
        "name": "Glow 6",
        "dot": "#86c0fe",
        "params": {
          "enabled": true,
          "variant": "default",
          "glow": false,
          "blur": 0,
          "inactiveZone": 0.01,
          "proximity": 64,
          "spread": 40,
          "movementDuration": 1.4,
          "borderWidth": 2,
          "color1": "#86c0fe",
          "color2": "#86c0fe",
          "color3": "#86c0fe",
          "color4": "#86c0fe"
        }
      },
      {
        "id": "glow_1797802302266_341o",
        "name": "Glow 7",
        "dot": "#ffef85",
        "params": {
          "enabled": true,
          "variant": "default",
          "glow": false,
          "blur": 0,
          "inactiveZone": 0.01,
          "proximity": 64,
          "spread": 40,
          "movementDuration": 1.4,
          "borderWidth": 2,
          "color1": "#ffef85",
          "color2": "#ffe27a",
          "color3": "#ffd952",
          "color4": "#ffc342"
        }
      },
      {
        "id": "glow_1797803029238_o5xx",
        "name": "Glow 8",
        "dot": "#fffff5",
        "params": {
          "enabled": true,
          "variant": "default",
          "glow": false,
          "blur": 0,
          "inactiveZone": 0.01,
          "proximity": 64,
          "spread": 40,
          "movementDuration": 1.4,
          "borderWidth": 2,
          "color1": "#fffff5",
          "color2": "#ffda9f",
          "color3": "#ffaa81",
          "color4": "#ffb47a"
        }
      }
    ],
    "flame": [],
    "shader": [
      {
        "id": "shader_1797801969376_ynxw",
        "name": "Shader 1",
        "dot": "#ffffff",
        "params": {
          "zoom": 1.75,
          "cellSize": 0.22,
          "speed": 2.1,
          "brightness": 0.75,
          "lineWidth": 0.004,
          "chromaSplit": 0.07,
          "colorR": 2,
          "colorG": 2,
          "colorB": 2,
          "contrast": 0.6,
          "opacity": 1,
          "durationMs": 3700,
          "continuousLoop": false,
          "blendMode": "normal"
        }
      }
    ]
  }
};

export const BAKED_AURA2_CARD_TUNING: Partial<PrototypeCardTuning> | null = {
  "vibrancy": 1.08,
  "blendSpread": 0.5,
  "neonGlow": 1.15,
  "metallicReflection": 1.15,
  "chromaticAberration": 1.05,
  "lensFlareIntensity": 1.1,
  "rainbowSpeed": 1,
  "voidContrast": 0.58,
  "foilAndMotes": 1,
  "contourOpacity": 0.68,
  "hollowStroke": 1.55,
  "breathSpeed": 1,
  "tilt3D": true,
  "minimalCard": true,
  "soundEnabled": true
};

import { MainframeAuraConfig } from '../types/kanji';
import { MAINFRAME_AURA_CONFIG } from './balanceConfig';

/**
 * Centralized read-only mainframe aura & progression balance configuration.
 * All editable economy constants live in `src/engine/balanceConfig.ts`.
 */
export const DEFAULT_MAINFRAME_AURA_CONFIG: MainframeAuraConfig = MAINFRAME_AURA_CONFIG;

export function getActiveAuraConfig(): MainframeAuraConfig {
  return MAINFRAME_AURA_CONFIG;
}

// =============================================================================
// KUROGANE - LIVING JAPANESE 2.0: ADVANCED IMMERSION SHARED CONTRACT (PURE TS)
// Zero CSS/DOM imports so Node ESM tests and scripts load cleanly.
// =============================================================================

import type {
  ImmersionChannel,
  ImmersionLine,
  ImmersionSnippet,
  ImmersionTier,
} from '../data/livingImmersionData';
import type { HibikiListeningLevel } from './aura3';

export type { ImmersionChannel, ImmersionLine, ImmersionSnippet, ImmersionTier };

export type ImmersionLearningBand =
  | 'Foundation'
  | 'Daily independence'
  | 'Social fluency'
  | 'Media independence'
  | 'Advanced nuance';

export type ImmersionModalityFocus = 'reading' | 'listening' | 'dialogue_transfer';

export type ImmersionGenre =
  | 'notice'
  | 'chat'
  | 'social'
  | 'workplace'
  | 'announcement'
  | 'article'
  | 'game_scene'
  | 'fiction'
  | 'opinion'
  | 'spoken_listening';

export type ImmersionQuestionKind =
  | 'main_idea'
  | 'detail'
  | 'inference'
  | 'speaker_intent'
  | 'referent'
  | 'register'
  | 'implication'
  | 'reason_result'
  | 'paraphrase'
  | 'response';

export interface ImmersionQuestion {
  id: string;
  kind: ImmersionQuestionKind;
  promptJp: string;
  promptReading?: string;
  promptEn: string;
  format: 'mcq_jp' | 'typed_jp';
  optionsJp?: string[];
  optionsReading?: string[];
  optionsEn?: string[];
  correctIndex?: number;
  acceptedJp?: string[];
  requiredConceptsJp?: string[];
  sampleAnswerJp?: string;
  explanationJp: string;
  explanationEn: string;
  evidenceQuoteJp?: string;
  assessedWords?: string[];
}

export interface ImmersionTransferTask {
  id: string;
  scenarioJp: string;
  scenarioEn: string;
  goalJp: string;
  goalEn: string;
  partnerRole: string;
  register: 'Casual' | 'Neutral' | 'Polite' | 'Media';
  acceptedJp: string[];
  requiredKeywordsJp?: string[];
  sampleReplyJp: string;
  sampleReplyReading?: string;
  sampleReplyEn: string;
  airiCoachJp: string;
  airiCoachEn: string;
  assessedWords?: string[];
}

export interface ImmersionListeningMeta {
  level: HibikiListeningLevel;
  spokenSummaryJp: string;
  speakerNotes?: string;
  discourseFeatures?: string[];
}

export interface ImmersionEncounter extends ImmersionSnippet {
  band: ImmersionLearningBand;
  modalityFocus: ImmersionModalityFocus;
  genre: ImmersionGenre;
  titleJp?: string;
  questions: ImmersionQuestion[];
  listeningMeta?: ImmersionListeningMeta;
  conversationTransfer?: ImmersionTransferTask;
  linkedRouteIds?: string[];
  linkedSenseIds?: string[];
  linkedGrammarTags?: string[];
  isLongForm?: boolean;
}

export interface ImmersionSnippetUpgrade {
  snippetId: string;
  band?: ImmersionLearningBand;
  modalityFocus?: ImmersionModalityFocus;
  genre?: ImmersionGenre;
  titleJp?: string;
  questions: ImmersionQuestion[];
  listeningMeta?: ImmersionListeningMeta;
  conversationTransfer?: ImmersionTransferTask;
  linkedRouteIds?: string[];
  linkedSenseIds?: string[];
  linkedGrammarTags?: string[];
  isLongForm?: boolean;
}

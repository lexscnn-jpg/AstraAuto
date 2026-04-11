export { default as VoiceDesignDialogBase } from './VoiceDesignDialogBase'
export type { VoiceDesignMutationPayload, VoiceDesignMutationResult } from './voice-design-shared'
export { default as VoiceDesignGeneratorSection } from './VoiceDesignGeneratorSection'
export {
  DEFAULT_VOICE_SCHEME_COUNT,
  MIN_VOICE_SCHEME_COUNT,
  MAX_VOICE_SCHEME_COUNT,
  normalizeVoiceSchemeCount,
  createVoiceDesignPreferredName,
  generateVoiceDesignOptions,
  type GeneratedVoice,
} from './voice-design-shared'

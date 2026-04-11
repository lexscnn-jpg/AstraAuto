export const DEFAULT_VOICE_SCHEME_COUNT = 3
export const MIN_VOICE_SCHEME_COUNT = 1
export const MAX_VOICE_SCHEME_COUNT = 10

export interface MiniMaxSystemVoice {
  voiceId: string
  nameZh: string
  nameEn: string
  gender: 'male' | 'female' | 'child'
  lang: 'zh' | 'en'
  tags: string[]
}

export const MINIMAX_SYSTEM_VOICES: MiniMaxSystemVoice[] = [
  { voiceId: 'male-qn-qingse', nameZh: '青涩青年', nameEn: 'Youthful Male', gender: 'male', lang: 'zh', tags: ['青年', '清澈'] },
  { voiceId: 'male-qn-jingying', nameZh: '精英青年', nameEn: 'Elite Young Male', gender: 'male', lang: 'zh', tags: ['精英', '干练'] },
  { voiceId: 'male-qn-badao', nameZh: '霸道青年', nameEn: 'Domineering Male', gender: 'male', lang: 'zh', tags: ['霸道', '强势'] },
  { voiceId: 'male-qn-daxuesheng', nameZh: '大学生', nameEn: 'College Male', gender: 'male', lang: 'zh', tags: ['阳光', '学生'] },
  { voiceId: 'junlang_nanyou', nameZh: '俊朗男友', nameEn: 'Handsome Boyfriend', gender: 'male', lang: 'zh', tags: ['温暖', '男友'] },
  { voiceId: 'badao_shaoye', nameZh: '霸道少爷', nameEn: 'Arrogant Young Master', gender: 'male', lang: 'zh', tags: ['霸总', '少爷'] },
  { voiceId: 'lengdan_xiongzhang', nameZh: '冷淡学长', nameEn: 'Aloof Senior', gender: 'male', lang: 'zh', tags: ['冷漠', '学长'] },
  { voiceId: 'chunzhen_xuedi', nameZh: '纯真学弟', nameEn: 'Innocent Junior', gender: 'male', lang: 'zh', tags: ['纯真', '学弟'] },
  { voiceId: 'bingjiao_didi', nameZh: '病娇弟弟', nameEn: 'Yandere Brother', gender: 'male', lang: 'zh', tags: ['病娇', '弟弟'] },
  { voiceId: 'Chinese (Mandarin)_Reliable_Executive', nameZh: '沉稳高管', nameEn: 'Steady Executive', gender: 'male', lang: 'zh', tags: ['成熟', '高管'] },
  { voiceId: 'Chinese (Mandarin)_Unrestrained_Young_Man', nameZh: '不羁青年', nameEn: 'Unrestrained Youth', gender: 'male', lang: 'zh', tags: ['不羁', '自由'] },
  { voiceId: 'female-shaonv', nameZh: '少女', nameEn: 'Young Girl', gender: 'female', lang: 'zh', tags: ['少女', '清纯'] },
  { voiceId: 'female-yujie', nameZh: '御姐', nameEn: 'Mature Lady', gender: 'female', lang: 'zh', tags: ['御姐', '成熟'] },
  { voiceId: 'female-chengshu', nameZh: '成熟女性', nameEn: 'Mature Woman', gender: 'female', lang: 'zh', tags: ['知性', '稳重'] },
  { voiceId: 'female-tianmei', nameZh: '甜美女声', nameEn: 'Sweet Female', gender: 'female', lang: 'zh', tags: ['甜美', '温柔'] },
  { voiceId: 'tianxin_xiaoling', nameZh: '甜心小玲', nameEn: 'Sweetheart Ling', gender: 'female', lang: 'zh', tags: ['甜心', '可爱'] },
  { voiceId: 'qiaopi_mengmei', nameZh: '俏皮萌妹', nameEn: 'Playful Cutie', gender: 'female', lang: 'zh', tags: ['俏皮', '萌妹'] },
  { voiceId: 'wumei_yujie', nameZh: '妩媚御姐', nameEn: 'Charming Lady', gender: 'female', lang: 'zh', tags: ['妩媚', '魅力'] },
  { voiceId: 'diadia_xuemei', nameZh: '嗲嗲学妹', nameEn: 'Cute Junior Girl', gender: 'female', lang: 'zh', tags: ['嗲嗲', '学妹'] },
  { voiceId: 'danya_xuejie', nameZh: '淡雅学姐', nameEn: 'Elegant Senior Girl', gender: 'female', lang: 'zh', tags: ['淡雅', '学姐'] },
  { voiceId: 'Chinese (Mandarin)_News_Anchor', nameZh: '新闻女声', nameEn: 'News Anchor Female', gender: 'female', lang: 'zh', tags: ['播音', '标准'] },
  { voiceId: 'Chinese (Mandarin)_Mature_Woman', nameZh: '傲娇御姐', nameEn: 'Tsundere Lady', gender: 'female', lang: 'zh', tags: ['傲娇', '御姐'] },
  { voiceId: 'Arrogant_Miss', nameZh: '嚣张小姐', nameEn: 'Arrogant Miss', gender: 'female', lang: 'zh', tags: ['嚣张', '千金'] },
  { voiceId: 'clever_boy', nameZh: '聪慧男童', nameEn: 'Clever Boy', gender: 'child', lang: 'zh', tags: ['男童', '聪明'] },
  { voiceId: 'cute_boy', nameZh: '可爱男童', nameEn: 'Cute Boy', gender: 'child', lang: 'zh', tags: ['男童', '可爱'] },
  { voiceId: 'lovely_girl', nameZh: '萌萌女童', nameEn: 'Lovely Girl', gender: 'child', lang: 'zh', tags: ['女童', '萌'] },
  { voiceId: 'English_expressive_narrator', nameZh: '表达力旁白', nameEn: 'Expressive Narrator', gender: 'male', lang: 'en', tags: ['narrator', 'expressive'] },
  { voiceId: 'English_magnetic_voiced_man', nameZh: '磁性男声', nameEn: 'Magnetic Male', gender: 'male', lang: 'en', tags: ['magnetic', 'deep'] },
  { voiceId: 'English_Trustworth_Man', nameZh: '可信赖男声', nameEn: 'Trustworthy Man', gender: 'male', lang: 'en', tags: ['trust', 'calm'] },
  { voiceId: 'English_Aussie_Bloke', nameZh: '澳洲小哥', nameEn: 'Aussie Bloke', gender: 'male', lang: 'en', tags: ['aussie', 'casual'] },
  { voiceId: 'English_radiant_girl', nameZh: '阳光女孩', nameEn: 'Radiant Girl', gender: 'female', lang: 'en', tags: ['radiant', 'bright'] },
  { voiceId: 'English_compelling_lady1', nameZh: '魅力女声', nameEn: 'Compelling Lady', gender: 'female', lang: 'en', tags: ['compelling', 'elegant'] },
  { voiceId: 'English_Upbeat_Woman', nameZh: '活力女声', nameEn: 'Upbeat Woman', gender: 'female', lang: 'en', tags: ['upbeat', 'energetic'] },
  { voiceId: 'English_CalmWoman', nameZh: '沉静女声', nameEn: 'Calm Woman', gender: 'female', lang: 'en', tags: ['calm', 'soothing'] },
  { voiceId: 'English_Graceful_Lady', nameZh: '优雅女声', nameEn: 'Graceful Lady', gender: 'female', lang: 'en', tags: ['graceful', 'refined'] },
]

export type VoiceDesignMutationPayload = {
  voicePrompt: string
  previewText: string
  preferredName: string
  language: 'zh'
}

export type VoiceDesignMutationResult = {
  voiceId?: string
  audioBase64?: string
  detail?: string
}

export type GeneratedVoice = {
  voiceId: string
  audioBase64: string
  audioUrl: string
}

export function normalizeVoiceSchemeCount(input: string | number | undefined): number {
  const rawValue = typeof input === 'number' ? input : Number.parseInt(input ?? '', 10)
  if (!Number.isFinite(rawValue)) return DEFAULT_VOICE_SCHEME_COUNT
  return Math.min(MAX_VOICE_SCHEME_COUNT, Math.max(MIN_VOICE_SCHEME_COUNT, rawValue))
}

export function createVoiceDesignPreferredName(index: number, now: () => number = Date.now): string {
  return `voice_${now().toString(36)}_${index + 1}`.slice(0, 16)
}

interface GenerateVoiceDesignOptionsParams {
  count: string | number | undefined
  voicePrompt: string
  previewText: string
  defaultPreviewText: string
  language?: 'zh'
  onDesignVoice: (payload: VoiceDesignMutationPayload) => Promise<VoiceDesignMutationResult>
  createPreferredName?: (index: number) => string
}

export async function generateVoiceDesignOptions({
  count,
  voicePrompt,
  previewText,
  defaultPreviewText,
  language = 'zh',
  onDesignVoice,
  createPreferredName = (index) => createVoiceDesignPreferredName(index),
}: GenerateVoiceDesignOptionsParams): Promise<GeneratedVoice[]> {
  const trimmedPrompt = voicePrompt.trim()
  if (!trimmedPrompt) throw new Error('VOICE_PROMPT_REQUIRED')

  const resolvedPreviewText = previewText.trim() || defaultPreviewText
  const resolvedCount = normalizeVoiceSchemeCount(count)
  const voices: GeneratedVoice[] = []

  for (let index = 0; index < resolvedCount; index += 1) {
    const result = await onDesignVoice({
      voicePrompt: trimmedPrompt,
      previewText: resolvedPreviewText,
      preferredName: createPreferredName(index),
      language,
    })

    if (!result.audioBase64) continue
    if (typeof result.voiceId !== 'string' || result.voiceId.length === 0) {
      throw new Error('VOICE_DESIGN_INVALID_RESPONSE: missing voiceId')
    }

    voices.push({
      voiceId: result.voiceId,
      audioBase64: result.audioBase64,
      audioUrl: `data:audio/wav;base64,${result.audioBase64}`,
    })
  }

  if (voices.length === 0) throw new Error('VOICE_DESIGN_EMPTY_RESULT')

  return voices
}

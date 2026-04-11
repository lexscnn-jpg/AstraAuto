'use client'

import { useState, useEffect, useCallback } from 'react'
import { AppIcon } from '@/components/ui/icons'

interface PromptCardProps {
  promptId: string
  labelZh: string
  labelEn: string
  variableKeys: string[]
  locale: string
  overrideZh: string | undefined
  overrideEn: string | undefined
  defaultZh: string | undefined
  defaultEn: string | undefined
  expanded: boolean
  onToggleExpand: () => void
  onOverrideChange: (key: string, value: string) => void
  onRemoveOverride: (key: string) => void
  onRequestDefault: (promptId: string) => Promise<Record<string, string>>
  t: (key: string) => string
}

type PromptLocale = 'zh' | 'en'

export function PromptCard({
  promptId,
  labelZh,
  labelEn,
  variableKeys,
  locale,
  overrideZh,
  overrideEn,
  defaultZh,
  defaultEn,
  expanded,
  onToggleExpand,
  onOverrideChange,
  onRemoveOverride,
  onRequestDefault,
  t,
}: PromptCardProps) {
  const [promptLocale, setPromptLocale] = useState<PromptLocale>(locale === 'en' ? 'en' : 'zh')
  const [localZh, setLocalZh] = useState(overrideZh ?? '')
  const [localEn, setLocalEn] = useState(overrideEn ?? '')
  const [defaultsLoaded, setDefaultsLoaded] = useState(false)

  useEffect(() => { setLocalZh(overrideZh ?? '') }, [overrideZh])
  useEffect(() => { setLocalEn(overrideEn ?? '') }, [overrideEn])

  const loadDefaults = useCallback(async () => {
    if (defaultsLoaded) return
    await onRequestDefault(promptId)
    setDefaultsLoaded(true)
  }, [defaultsLoaded, onRequestDefault, promptId])

  useEffect(() => {
    if (expanded && !defaultsLoaded) {
      loadDefaults()
    }
  }, [expanded, defaultsLoaded, loadDefaults])

  const currentOverride = promptLocale === 'zh' ? overrideZh : overrideEn
  const currentDefault = promptLocale === 'zh' ? defaultZh : defaultEn
  const currentLocal = promptLocale === 'zh' ? localZh : localEn
  const isCustomized = !!currentOverride
  const displayLabel = locale === 'en' ? labelEn : labelZh

  const displayValue = currentLocal || currentDefault || ''

  const handleChange = (value: string) => {
    if (promptLocale === 'zh') setLocalZh(value)
    else setLocalEn(value)

    const key = `${promptId}:${promptLocale}`
    if (value.trim() === '' || value.trim() === (currentDefault || '').trim()) {
      onRemoveOverride(key)
    } else {
      onOverrideChange(key, value)
    }
  }

  const handleReset = () => {
    if (!confirm(t('card.resetConfirm'))) return
    const keyZh = `${promptId}:zh`
    const keyEn = `${promptId}:en`
    onRemoveOverride(keyZh)
    onRemoveOverride(keyEn)
    setLocalZh('')
    setLocalEn('')
  }

  const missingVars = variableKeys.filter((v) => {
    if (!currentLocal) return false
    return !currentLocal.includes(`{${v}}`) && !currentLocal.includes(`{{${v}}}`)
  })

  const hasAnyOverride = !!overrideZh || !!overrideEn

  return (
    <div className="glass-surface rounded-2xl border border-[var(--glass-stroke-base)] overflow-hidden transition-all">
      <button
        type="button"
        onClick={onToggleExpand}
        className="w-full flex items-center justify-between px-5 py-3.5 text-left hover:bg-[var(--glass-bg-muted)] transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-[13px] font-semibold text-[var(--glass-text-primary)] truncate">
            {displayLabel}
          </span>
          <code className="text-[10px] text-[var(--glass-text-tertiary)] bg-[var(--glass-bg-muted)] px-1.5 py-0.5 rounded font-mono shrink-0">
            {promptId}
          </code>
          {hasAnyOverride ? (
            <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded shrink-0">
              {t('card.customized')}
            </span>
          ) : (
            <span className="text-[10px] font-medium text-[var(--glass-text-tertiary)] bg-[var(--glass-bg-muted)] px-1.5 py-0.5 rounded shrink-0">
              {t('card.default')}
            </span>
          )}
        </div>
        <AppIcon
          name={expanded ? 'chevronUp' : 'chevronDown'}
          className="w-4 h-4 text-[var(--glass-text-tertiary)] shrink-0"
        />
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-3 border-t border-[var(--glass-stroke-base)]">
          <div className="flex items-center justify-between pt-3">
            <div className="flex items-center gap-2">
              {(['zh', 'en'] as const).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setPromptLocale(loc)}
                  className={`text-[11px] px-2.5 py-1 rounded-lg transition-all ${
                    promptLocale === loc
                      ? 'glass-btn-base glass-btn-tone-info'
                      : 'text-[var(--glass-text-secondary)] hover:bg-[var(--glass-bg-muted)]'
                  }`}
                >
                  {t(`locale.${loc}`)}
                </button>
              ))}
            </div>
            {hasAnyOverride && (
              <button
                type="button"
                onClick={handleReset}
                className="text-[11px] text-red-500 hover:text-red-600 transition-colors"
              >
                {t('card.resetToDefault')}
              </button>
            )}
          </div>

          {variableKeys.length > 0 && (
            <div className="text-[11px] text-[var(--glass-text-tertiary)]">
              <span className="font-medium">{t('card.variableHint')}</span>{' '}
              {variableKeys.map((v, i) => (
                <span key={v}>
                  <code className="text-blue-500 dark:text-blue-400 bg-blue-500/10 px-1 py-0.5 rounded font-mono">
                    {`{${v}}`}
                  </code>
                  {i < variableKeys.length - 1 && <span className="mx-1">·</span>}
                </span>
              ))}
            </div>
          )}

          <textarea
            value={displayValue}
            onChange={(e) => handleChange(e.target.value)}
            placeholder={t('card.placeholder')}
            rows={12}
            className="w-full glass-input-base rounded-xl px-4 py-3 text-[12px] font-mono leading-relaxed resize-y min-h-[160px] max-h-[500px]"
          />

          {isCustomized && missingVars.length > 0 && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400">
              <AppIcon name="alert" className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="text-[11px]">
                {t('card.missingVars').replace('{vars}', missingVars.map((v) => `{${v}}`).join(', '))}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

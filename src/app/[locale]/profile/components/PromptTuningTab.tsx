'use client'

import { useState, useCallback, useMemo } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { AppIcon } from '@/components/ui/icons'
import { usePromptOverrides } from './prompt-tuning/usePromptOverrides'
import { PromptCard } from './prompt-tuning/PromptCard'

const GROUP_ORDER = [
  'storyCreation',
  'storyToScript',
  'scriptToStoryboard',
  'editingHelpers',
  'shortDrama',
] as const

const GROUP_ICONS: Record<string, string> = {
  storyCreation: 'edit',
  storyToScript: 'fileText',
  scriptToStoryboard: 'film',
  editingHelpers: 'settingsHex',
  shortDrama: 'clapperboard',
}

export default function PromptTuningTab() {
  const t = useTranslations('profile.promptTuning')
  const locale = useLocale()
  const {
    catalog,
    overrides,
    defaults,
    loading,
    saveStatus,
    updateOverride,
    removeOverride,
    resetAll,
    fetchDefault,
  } = usePromptOverrides()

  const [expandedSet, setExpandedSet] = useState<Set<string>>(new Set())

  const toggleExpand = useCallback((promptId: string) => {
    setExpandedSet((prev) => {
      const next = new Set(prev)
      if (next.has(promptId)) next.delete(promptId)
      else next.add(promptId)
      return next
    })
  }, [])

  const expandAll = useCallback(() => {
    setExpandedSet(new Set(catalog.map((m) => m.promptId)))
  }, [catalog])

  const collapseAll = useCallback(() => {
    setExpandedSet(new Set())
  }, [])

  const handleResetAll = useCallback(() => {
    if (!confirm(t('actions.resetAllConfirm'))) return
    resetAll()
  }, [resetAll, t])

  const grouped = useMemo(() => {
    const map = new Map<string, typeof catalog>()
    for (const group of GROUP_ORDER) map.set(group, [])
    for (const item of catalog) {
      const list = map.get(item.group)
      if (list) list.push(item)
    }
    return map
  }, [catalog])

  const customizedCount = Object.keys(overrides).length

  const saveStatusColors: Record<string, string> = {
    idle: '',
    saving: 'text-blue-500',
    saved: 'text-emerald-600 dark:text-emerald-400',
    error: 'text-red-500',
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="flex items-center gap-3 text-[var(--glass-text-secondary)]">
          <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">{t('loading')}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-8">
        <div className="max-w-5xl mx-auto space-y-8">
          {/* Header / 标题栏 */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 mb-1">
                <span className="glass-surface-soft inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--glass-text-secondary)]">
                  <AppIcon name="sparklesAlt" className="w-4 h-4" />
                </span>
                <h2 className="text-xl font-bold text-[var(--glass-text-primary)]">{t('title')}</h2>
                {customizedCount > 0 && (
                  <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                    {customizedCount}
                  </span>
                )}
              </div>
              <p className="text-[13px] text-[var(--glass-text-secondary)] ml-[38px]">{t('subtitle')}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {saveStatus !== 'idle' && (
                <span className={`text-[11px] ${saveStatusColors[saveStatus]}`}>
                  {t(`saveStatus.${saveStatus}`)}
                </span>
              )}
              <button
                type="button"
                onClick={expandAll}
                className="text-[11px] px-2.5 py-1 rounded-lg text-[var(--glass-text-secondary)] hover:bg-[var(--glass-bg-muted)] transition-colors"
              >
                {t('actions.expandAll')}
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="text-[11px] px-2.5 py-1 rounded-lg text-[var(--glass-text-secondary)] hover:bg-[var(--glass-bg-muted)] transition-colors"
              >
                {t('actions.collapseAll')}
              </button>
              {customizedCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="text-[11px] px-2.5 py-1 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors"
                >
                  {t('actions.resetAll')}
                </button>
              )}
            </div>
          </div>

          {/* Groups / 分组列表 */}
          {GROUP_ORDER.map((groupId) => {
            const items = grouped.get(groupId)
            if (!items || items.length === 0) return null
            const iconName = GROUP_ICONS[groupId] || 'bolt'
            return (
              <section key={groupId}>
                <h3 className="text-[15px] font-bold text-[var(--glass-text-primary)] mb-3 flex items-center gap-2">
                  <AppIcon name={iconName as 'edit'} className="w-4.5 h-4.5 text-[var(--glass-text-secondary)]" />
                  {t(`groups.${groupId}`)}
                  <span className="text-[11px] font-normal text-[var(--glass-text-tertiary)]">
                    ({items.length})
                  </span>
                </h3>
                <div className="space-y-2">
                  {items.map((meta) => {
                    const defaultTemplates = defaults[meta.promptId]
                    return (
                      <PromptCard
                        key={meta.promptId}
                        promptId={meta.promptId}
                        labelZh={meta.labelZh}
                        labelEn={meta.labelEn}
                        variableKeys={meta.variableKeys}
                        locale={locale}
                        overrideZh={overrides[`${meta.promptId}:zh`]}
                        overrideEn={overrides[`${meta.promptId}:en`]}
                        defaultZh={defaultTemplates?.zh}
                        defaultEn={defaultTemplates?.en}
                        expanded={expandedSet.has(meta.promptId)}
                        onToggleExpand={() => toggleExpand(meta.promptId)}
                        onOverrideChange={updateOverride}
                        onRemoveOverride={removeOverride}
                        onRequestDefault={fetchDefault}
                        t={t}
                      />
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}

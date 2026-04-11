'use client'

import { useTranslations } from 'next-intl'
import type { ShortDramaStep } from './ShortDramaStage'

interface ResultDisplayPanelProps {
  step: ShortDramaStep
  result?: string
  isLoading: boolean
  onPrevious: () => void
  onNext?: () => void
}

export function ResultDisplayPanel({
  step,
  result,
  isLoading,
  onPrevious,
  onNext,
}: ResultDisplayPanelProps) {
  const t = useTranslations('shortDrama')
  const stepT = useTranslations(`shortDrama.${step}`)
  const actionsT = useTranslations('shortDrama.actions')

  return (
    <div className="space-y-6">
      <div className="bg-[var(--glass-bg)] rounded-2xl p-6 border border-[var(--glass-border)]">
        <h3 className="text-lg font-semibold text-[var(--glass-text-primary)] mb-1">
          {stepT('title')}
        </h3>
        <p className="text-sm text-[var(--glass-text-secondary)] mb-6">
          {stepT('description')}
        </p>

        <button
          disabled={isLoading}
          className="w-full py-3 rounded-xl bg-[var(--glass-accent-from)] text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? t('status.inProgress') : stepT('generate')}
        </button>
      </div>

      {result && (
        <div className="bg-[var(--glass-bg)] rounded-2xl p-6 border border-[var(--glass-border)]">
          <h4 className="text-sm font-semibold text-[var(--glass-text-primary)] mb-4">
            {t('status.completed')}
          </h4>
          <pre className="text-sm text-[var(--glass-text-secondary)] whitespace-pre-wrap font-mono bg-[var(--glass-bg-muted)] rounded-xl p-4 max-h-96 overflow-y-auto">
            {result}
          </pre>
        </div>
      )}

      <div className="flex justify-between">
        <button
          onClick={onPrevious}
          className="px-6 py-2 rounded-xl bg-[var(--glass-bg-muted)] text-[var(--glass-text-secondary)] font-medium hover:bg-[var(--glass-bg-muted)]/80 transition-colors"
        >
          ← {actionsT('previous')}
        </button>

        {onNext && (
          <button
            onClick={onNext}
            disabled={!result}
            className="px-6 py-2 rounded-xl bg-[var(--glass-accent-from)] text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {actionsT('next')} →
          </button>
        )}
      </div>
    </div>
  )
}

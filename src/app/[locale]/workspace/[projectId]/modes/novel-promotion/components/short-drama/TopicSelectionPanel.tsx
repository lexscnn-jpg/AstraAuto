'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

interface TopicSelectionPanelProps {
  isLoading: boolean
  setIsLoading: (loading: boolean) => void
  result?: string
  onResult: (result: string) => void
  onNext: () => void
}

export function TopicSelectionPanel({
  isLoading,
  result,
  onNext,
}: TopicSelectionPanelProps) {
  const t = useTranslations('shortDrama.topicSelection')
  const [genre, setGenre] = useState('')
  const [audience, setAudience] = useState('')
  const [platform, setPlatform] = useState('')

  return (
    <div className="space-y-6">
      <div className="bg-[var(--glass-bg)] rounded-2xl p-6 border border-[var(--glass-border)]">
        <h3 className="text-lg font-semibold text-[var(--glass-text-primary)] mb-1">
          {t('title')}
        </h3>
        <p className="text-sm text-[var(--glass-text-secondary)] mb-6">
          {t('description')}
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--glass-text-secondary)] mb-1.5">
              {t('genreLabel')}
            </label>
            <input
              type="text"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              placeholder={t('genrePlaceholder')}
              className="w-full px-4 py-2.5 rounded-xl bg-[var(--glass-bg-muted)] border border-[var(--glass-border)] text-[var(--glass-text-primary)] placeholder:text-[var(--glass-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--glass-accent-from)]/50"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--glass-text-secondary)] mb-1.5">
                {t('audienceLabel')}
              </label>
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                placeholder={t('audiencePlaceholder')}
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--glass-bg-muted)] border border-[var(--glass-border)] text-[var(--glass-text-primary)] placeholder:text-[var(--glass-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--glass-accent-from)]/50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--glass-text-secondary)] mb-1.5">
                {t('platformLabel')}
              </label>
              <input
                type="text"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                placeholder={t('platformPlaceholder')}
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--glass-bg-muted)] border border-[var(--glass-border)] text-[var(--glass-text-primary)] placeholder:text-[var(--glass-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--glass-accent-from)]/50"
              />
            </div>
          </div>

          <button
            disabled={!genre.trim() || isLoading}
            className="w-full py-3 rounded-xl bg-[var(--glass-accent-from)] text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? '生成中...' : t('generate')}
          </button>
        </div>
      </div>

      {result && (
        <div className="bg-[var(--glass-bg)] rounded-2xl p-6 border border-[var(--glass-border)]">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-semibold text-[var(--glass-text-primary)]">
              选题报告
            </h4>
            <button
              onClick={onNext}
              className="px-4 py-1.5 rounded-lg bg-[var(--glass-accent-from)] text-white text-sm font-medium hover:opacity-90 transition-opacity"
            >
              下一步 →
            </button>
          </div>
          <pre className="text-sm text-[var(--glass-text-secondary)] whitespace-pre-wrap font-mono bg-[var(--glass-bg-muted)] rounded-xl p-4 max-h-96 overflow-y-auto">
            {result}
          </pre>
        </div>
      )}
    </div>
  )
}

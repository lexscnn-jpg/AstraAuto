'use client'

/**
 * AI 帮我写 — 两阶段模态框
 *
 * Phase 1 (input):    用户输入创意 → 点击「生成剧本大纲」
 * Phase 2 (loading):  动态进度动画
 * Phase 3 (outline):  大纲预览，可编辑 → 确认使用 / 重新生成
 */

import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { AppIcon } from '@/components/ui/icons'

type ModalPhase = 'input' | 'loading' | 'outline' | 'error'

const STATUS_KEYS = [
  'statusPreparing',
  'statusThinking',
  'statusWriting',
  'statusPolishing',
  'statusAlmostDone',
] as const

const STATUS_ROTATE_INTERVAL = 4000

interface AiWriteModalProps {
  open: boolean
  phase: ModalPhase
  onClose: () => void
  /** Phase 1: user submits creative prompt → generate outline */
  onGenerateOutline: (prompt: string) => void
  /** Phase 3: user confirms the (possibly edited) outline */
  onConfirmOutline: (outlineText: string) => void
  /** Phase 3: user requests regeneration with original prompt */
  onRegenerateOutline: () => void
  t: (key: string, values?: Record<string, string | number>) => string
  progress?: number | null
  error?: string | null
  elapsedSeconds?: number
  outlineText?: string
}

function countEpisodesInOutline(text: string): number {
  const matches = text.match(/^第\d+集[：:]/gm)
  if (matches) return matches.length
  const enMatches = text.match(/^Episode\s*\d+[：:]/gim)
  return enMatches ? enMatches.length : 0
}

export default function AiWriteModal({
  open,
  phase,
  onClose,
  onGenerateOutline,
  onConfirmOutline,
  onRegenerateOutline,
  t,
  progress,
  error,
  elapsedSeconds = 0,
  outlineText: outlineTextProp = '',
}: AiWriteModalProps) {
  const [promptText, setPromptText] = useState('')
  const [editedOutline, setEditedOutline] = useState('')
  const [statusIdx, setStatusIdx] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (outlineTextProp) {
      setEditedOutline(outlineTextProp)
    }
  }, [outlineTextProp])

  useEffect(() => {
    if (phase === 'loading') {
      setStatusIdx(0)
      timerRef.current = setInterval(() => {
        setStatusIdx((prev) => (prev + 1) % STATUS_KEYS.length)
      }, STATUS_ROTATE_INTERVAL)
    } else {
      if (timerRef.current) clearInterval(timerRef.current)
      timerRef.current = null
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [phase])

  const handleClose = useCallback(() => {
    setPromptText('')
    setEditedOutline('')
    onClose()
  }, [onClose])

  const handleSubmitPrompt = useCallback(() => {
    if (!promptText.trim() || phase === 'loading') return
    onGenerateOutline(promptText.trim())
  }, [promptText, phase, onGenerateOutline])

  const handleConfirm = useCallback(() => {
    if (!editedOutline.trim()) return
    onConfirmOutline(editedOutline)
  }, [editedOutline, onConfirmOutline])

  const episodeCount = useMemo(() => countEpisodesInOutline(editedOutline), [editedOutline])

  if (!open) return null

  const isLoading = phase === 'loading'
  const hasProgress = typeof progress === 'number' && progress > 0
  const statusText = t(STATUS_KEYS[statusIdx])

  return (
    <div
      className="fixed inset-0 glass-overlay flex items-center justify-center z-50 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        className={`w-full mx-4 relative transition-all duration-300 ${
          phase === 'outline' ? 'max-w-2xl' : 'max-w-lg'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="glass-surface-modal rounded-2xl p-6 space-y-5">
          {/* ── Header ── */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(139,92,246,0.15))' }}
              >
                <AppIcon name="sparkles" className="w-5 h-5 text-[#7c3aed]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[var(--glass-text-primary)]">
                  {phase === 'outline' ? t('outlineReady') : t('modalTitle')}
                </h3>
                <p className="text-xs text-[var(--glass-text-tertiary)]">
                  {phase === 'outline' ? t('outlineSubtitle') : t('modalSubtitle')}
                </p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="glass-icon-btn-sm"
            >
              <AppIcon name="close" className="w-4 h-4" />
            </button>
          </div>

          {/* ── Phase: Loading ── */}
          {isLoading && (
            <div className="flex flex-col items-center gap-4 py-6">
              <div className="relative w-16 h-16">
                <div
                  className="absolute inset-0 rounded-full"
                  style={{ border: '3px solid rgba(124,58,237,0.15)' }}
                />
                <div
                  className="absolute inset-0 rounded-full animate-spin"
                  style={{
                    border: '3px solid transparent',
                    borderTopColor: '#7c3aed',
                    borderRightColor: '#3b82f6',
                  }}
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <AppIcon name="sparkles" className="w-6 h-6 text-[#7c3aed] animate-pulse" />
                </div>
              </div>
              <p className="text-sm font-medium text-[var(--glass-text-secondary)] transition-opacity duration-500">
                {statusText}
              </p>
              {hasProgress && (
                <div className="w-full max-w-xs">
                  <div className="h-1.5 rounded-full bg-[var(--glass-stroke-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{
                        width: `${Math.min(progress!, 100)}%`,
                        background: 'linear-gradient(90deg, #3b82f6, #7c3aed)',
                      }}
                    />
                  </div>
                  <p className="text-xs text-[var(--glass-text-tertiary)] text-center mt-1">
                    {Math.round(progress!)}%
                  </p>
                </div>
              )}
              {elapsedSeconds > 0 && (
                <p className="text-xs text-[var(--glass-text-tertiary)]">
                  {t('elapsedTime', { seconds: elapsedSeconds })}
                </p>
              )}
            </div>
          )}

          {/* ── Phase: Error ── */}
          {phase === 'error' && error && (
            <div className="rounded-xl p-4 space-y-3" style={{ background: 'rgba(239,68,68,0.08)' }}>
              <div className="flex items-start gap-2">
                <AppIcon name="alert" className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-red-600">{t('errorOccurred')}</p>
                  <p className="text-xs text-red-500/80 mt-0.5 break-words">{error}</p>
                </div>
              </div>
              <button
                onClick={onRegenerateOutline}
                className="w-full py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-500/10 transition-colors"
              >
                {t('retry')}
              </button>
            </div>
          )}

          {/* ── Phase: Input ── */}
          {(phase === 'input' || phase === 'error') && (
            <>
              <div>
                <label className="text-sm font-medium text-[var(--glass-text-secondary)] mb-2 block">
                  {t('inputLabel')}
                </label>
                <textarea
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder={t('placeholder')}
                  className="glass-textarea-base app-scrollbar h-36 px-4 py-3 text-sm resize-none placeholder:text-[var(--glass-text-tertiary)]"
                  autoFocus
                />
              </div>
              <div
                className="px-3 py-2 rounded-lg text-xs text-[var(--glass-text-tertiary)] leading-relaxed"
                style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.06), rgba(139,92,246,0.06))' }}
              >
                {t('hint')}
              </div>
            </>
          )}

          {/* ── Phase: Outline Review ── */}
          {phase === 'outline' && (
            <>
              {episodeCount > 0 && (
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
                    style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.12), rgba(139,92,246,0.12))', color: '#7c3aed' }}
                  >
                    {t('outlineEpisodeCount', { count: episodeCount })}
                  </span>
                </div>
              )}
              <textarea
                value={editedOutline}
                onChange={(e) => setEditedOutline(e.target.value)}
                className="glass-textarea-base app-scrollbar w-full px-4 py-3 text-sm resize-none placeholder:text-[var(--glass-text-tertiary)]"
                style={{ height: 'min(420px, 50vh)' }}
                autoFocus
              />
              <div
                className="px-3 py-2 rounded-lg text-xs text-[var(--glass-text-tertiary)] leading-relaxed"
                style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.06), rgba(139,92,246,0.06))' }}
              >
                {t('outlineHint')}
              </div>
            </>
          )}

          {/* ── Buttons ── */}
          <div className="flex items-center gap-3">
            {phase === 'outline' ? (
              <>
                <button
                  onClick={onRegenerateOutline}
                  className="flex-1 py-2.5 text-sm text-[var(--glass-text-tertiary)] hover:text-[var(--glass-text-secondary)] transition-colors rounded-xl"
                >
                  {t('regenerateOutline')}
                </button>
                <button
                  onClick={handleConfirm}
                  disabled={!editedOutline.trim()}
                  className="flex-1 py-3 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #3b82f6, #7c3aed)' }}
                >
                  <AppIcon name="check" className="w-4 h-4" />
                  <span>{t('confirmOutline')}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={handleClose}
                  className="flex-1 py-2.5 text-sm text-[var(--glass-text-tertiary)] hover:text-[var(--glass-text-secondary)] transition-colors rounded-xl"
                >
                  {t('cancel')}
                </button>
                {!isLoading && (
                  <button
                    onClick={handleSubmitPrompt}
                    disabled={!promptText.trim()}
                    className="flex-1 py-3 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg, #3b82f6, #7c3aed)' }}
                  >
                    <AppIcon name="sparkles" className="w-4 h-4" />
                    <span>{t('startOutline')}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

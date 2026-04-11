'use client'

import { useState, useCallback } from 'react'
import { useTranslations } from 'next-intl'
import type { TaskPresentationState } from '@/lib/task/presentation'
import { AppIcon } from '@/components/ui/icons'

type TaskStatusOverlayProps = {
  state: TaskPresentationState | null
  className?: string
  onCancel?: () => void
  onPause?: () => void
  onResume?: () => void
  isPaused?: boolean
  cancelPending?: boolean
}

export default function TaskStatusOverlay({
  state,
  className,
  onCancel,
  onPause,
  onResume,
  isPaused,
  cancelPending,
}: TaskStatusOverlayProps) {
  const t = useTranslations('common')
  const [confirmingCancel, setConfirmingCancel] = useState(false)

  const handleCancelClick = useCallback(() => {
    if (confirmingCancel) {
      onCancel?.()
      setConfirmingCancel(false)
    } else {
      setConfirmingCancel(true)
    }
  }, [confirmingCancel, onCancel])

  if (!state) return null
  if (state.mode !== 'overlay' && state.mode !== 'placeholder') return null
  const label = state.labelKey ? t(state.labelKey) : t('loading')
  const showActions = state.isRunning && (onCancel || onPause || onResume)

  return (
    <div
      className={[
        'absolute inset-0 flex flex-col items-center justify-center',
        'bg-[var(--glass-overlay)]',
        className || '',
      ].join(' ').trim()}
    >
      {state.isError ? (
        <AppIcon name="alertSolid" className="h-7 w-7 text-[var(--glass-tone-danger-fg)]" />
      ) : isPaused ? (
        <AppIcon name="pause" className="h-7 w-7 text-yellow-400" />
      ) : (
        <AppIcon name="loader" className="h-7 w-7 animate-spin text-white" />
      )}
      <span className="mt-2 text-xs text-white">{isPaused ? t('taskStatus.paused') : label}</span>

      {showActions && (
        <div className="mt-3 flex items-center gap-2">
          {isPaused && onResume ? (
            <button
              type="button"
              onClick={onResume}
              className="rounded-md bg-blue-600 px-3 py-1 text-xs text-white hover:bg-blue-500 transition-colors"
            >
              {t('taskActions.resume')}
            </button>
          ) : onPause && !isPaused ? (
            <button
              type="button"
              onClick={onPause}
              className="rounded-md bg-yellow-600 px-3 py-1 text-xs text-white hover:bg-yellow-500 transition-colors"
            >
              {t('taskActions.pause')}
            </button>
          ) : null}

          {onCancel && (
            <button
              type="button"
              onClick={handleCancelClick}
              onBlur={() => setConfirmingCancel(false)}
              disabled={cancelPending}
              className={[
                'rounded-md px-3 py-1 text-xs text-white transition-colors',
                confirmingCancel
                  ? 'bg-red-600 hover:bg-red-500'
                  : 'bg-white/20 hover:bg-white/30',
                cancelPending ? 'opacity-50 cursor-not-allowed' : '',
              ].join(' ').trim()}
            >
              {cancelPending
                ? t('taskActions.cancelling')
                : confirmingCancel
                  ? t('taskActions.confirmCancel')
                  : t('taskActions.cancel')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

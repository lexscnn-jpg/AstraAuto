'use client'

import { useTranslations } from 'next-intl'
import type { ShortDramaStep } from './ShortDramaStage'

interface ShortDramaStepNavProps {
  steps: ShortDramaStep[]
  currentStep: ShortDramaStep
  completedSteps: Set<ShortDramaStep>
  onStepClick: (step: ShortDramaStep) => void
}

export function ShortDramaStepNav({
  steps,
  currentStep,
  completedSteps,
  onStepClick,
}: ShortDramaStepNavProps) {
  const t = useTranslations('shortDrama.steps')

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 px-4">
      {steps.map((step, index) => {
        const isCurrent = step === currentStep
        const isCompleted = completedSteps.has(step)

        return (
          <div key={step} className="flex items-center gap-2">
            <button
              onClick={() => onStepClick(step)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                isCurrent
                  ? 'bg-[var(--glass-accent-from)] text-white shadow-md'
                  : isCompleted
                    ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
                    : 'bg-[var(--glass-bg-muted)] text-[var(--glass-text-secondary)] hover:bg-[var(--glass-bg-muted)]/80'
              }`}
            >
              {isCompleted && !isCurrent && '✓ '}
              {t(step)}
            </button>
            {index < steps.length - 1 && (
              <span className="text-[var(--glass-text-tertiary)] text-xs">→</span>
            )}
          </div>
        )
      })}
    </div>
  )
}

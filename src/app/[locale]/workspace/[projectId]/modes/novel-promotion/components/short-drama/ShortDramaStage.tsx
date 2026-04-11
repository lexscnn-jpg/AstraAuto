'use client'

import { useState, useCallback } from 'react'
import { useTranslations } from 'next-intl'
import { ShortDramaStepNav } from './ShortDramaStepNav'
import { TopicSelectionPanel } from './TopicSelectionPanel'
import { ResultDisplayPanel } from './ResultDisplayPanel'

export type ShortDramaStep =
  | 'topicSelection'
  | 'storyOutline'
  | 'characterDev'
  | 'episodeDirectory'
  | 'episodeScript'
  | 'qualityReview'
  | 'complianceCheck'
  | 'overseasAdapt'

const STEP_ORDER: ShortDramaStep[] = [
  'topicSelection',
  'storyOutline',
  'characterDev',
  'episodeDirectory',
  'episodeScript',
  'qualityReview',
  'complianceCheck',
  'overseasAdapt',
]

export type StepData = {
  topicReport?: string
  storyOutline?: string
  characters?: string
  episodeDirectory?: string
  episodeScripts?: Record<number, string>
  qualityReviews?: Record<number, string>
  complianceResult?: string
  overseasAdaptation?: string
}

export default function ShortDramaStage() {
  const t = useTranslations('shortDrama')
  const [currentStep, setCurrentStep] = useState<ShortDramaStep>('topicSelection')
  const [stepData, setStepData] = useState<StepData>({})
  const [isLoading, setIsLoading] = useState(false)

  const currentStepIndex = STEP_ORDER.indexOf(currentStep)

  const completedSteps = new Set<ShortDramaStep>()
  if (stepData.topicReport) completedSteps.add('topicSelection')
  if (stepData.storyOutline) completedSteps.add('storyOutline')
  if (stepData.characters) completedSteps.add('characterDev')
  if (stepData.episodeDirectory) completedSteps.add('episodeDirectory')
  if (stepData.episodeScripts && Object.keys(stepData.episodeScripts).length > 0)
    completedSteps.add('episodeScript')
  if (stepData.qualityReviews && Object.keys(stepData.qualityReviews).length > 0)
    completedSteps.add('qualityReview')
  if (stepData.complianceResult) completedSteps.add('complianceCheck')
  if (stepData.overseasAdaptation) completedSteps.add('overseasAdapt')

  const goToNext = useCallback(() => {
    if (currentStepIndex < STEP_ORDER.length - 1) {
      setCurrentStep(STEP_ORDER[currentStepIndex + 1])
    }
  }, [currentStepIndex])

  const goToPrevious = useCallback(() => {
    if (currentStepIndex > 0) {
      setCurrentStep(STEP_ORDER[currentStepIndex - 1])
    }
  }, [currentStepIndex])

  const updateStepData = useCallback((updates: Partial<StepData>) => {
    setStepData(prev => ({ ...prev, ...updates }))
  }, [])

  const getResultForStep = (step: ShortDramaStep): string | undefined => {
    switch (step) {
      case 'topicSelection': return stepData.topicReport
      case 'storyOutline': return stepData.storyOutline
      case 'characterDev': return stepData.characters
      case 'episodeDirectory': return stepData.episodeDirectory
      case 'complianceCheck': return stepData.complianceResult
      case 'overseasAdapt': return stepData.overseasAdaptation
      default: return undefined
    }
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-[var(--glass-text-primary)]">
          {t('title')}
        </h2>
        <p className="text-sm text-[var(--glass-text-secondary)] mt-1">
          {t('subtitle')}
        </p>
      </div>

      <ShortDramaStepNav
        steps={STEP_ORDER}
        currentStep={currentStep}
        completedSteps={completedSteps}
        onStepClick={setCurrentStep}
      />

      <div className="max-w-4xl mx-auto">
        {currentStep === 'topicSelection' && (
          <TopicSelectionPanel
            isLoading={isLoading}
            setIsLoading={setIsLoading}
            result={stepData.topicReport}
            onResult={(result) => {
              updateStepData({ topicReport: result })
            }}
            onNext={goToNext}
          />
        )}

        {currentStep !== 'topicSelection' && (
          <ResultDisplayPanel
            step={currentStep}
            result={getResultForStep(currentStep)}
            isLoading={isLoading}
            onPrevious={goToPrevious}
            onNext={currentStepIndex < STEP_ORDER.length - 1 ? goToNext : undefined}
          />
        )}
      </div>
    </div>
  )
}

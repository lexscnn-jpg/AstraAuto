'use client'

import React, { useState, useCallback, useRef } from 'react'
import { AppIcon } from '@/components/ui/icons'
import type { AppIconName } from '@/components/ui/icons'
import { ModelCapabilityDropdown } from '@/components/ui/config-modals/ModelCapabilityDropdown'
import type { CapabilityValue, ModelCapabilities } from '@/lib/model-config-contract'
import ImagePreviewModal from '@/shared/components/ui/ImagePreviewModal'

// ---------- types ----------
type ModelType = 'llm' | 'image' | 'video' | 'audio' | 'lipsync' | 'voicedesign' | 'music'

interface ModelOption {
    modelKey: string
    name: string
    provider: string
    providerName?: string
    capabilities?: ModelCapabilities
}

type DefaultModelField =
    | 'analysisModel'
    | 'storyboardLlmModel'
    | 'characterModel'
    | 'locationModel'
    | 'storyboardModel'
    | 'editModel'
    | 'videoModel'
    | 'audioModel'
    | 'lipSyncModel'
    | 'voiceDesignModel'
    | 'musicDesignModel'

interface DefaultModelCardsProps {
    t: (key: string) => string
    defaultModels: {
        analysisModel?: string
        storyboardLlmModel?: string
        characterModel?: string
        locationModel?: string
        storyboardModel?: string
        editModel?: string
        videoModel?: string
        audioModel?: string
        lipSyncModel?: string
        voiceDesignModel?: string
        musicDesignModel?: string
    }
    getEnabledModelsByType: (type: ModelType) => ModelOption[]
    parseModelKey: (key: string | undefined | null) => { provider: string; modelId: string } | null
    encodeModelKey: (provider: string, modelId: string) => string
    getProviderDisplayName: (providerId: string, locale: string) => string
    locale: string
    updateDefaultModel: (field: string, value: string, capFields?: Array<{ field: string; options: CapabilityValue[] }>) => void
    batchUpdateDefaultModels: (fields: string[], value: string, capFields?: Array<{ field: string; options: CapabilityValue[] }>) => void
    extractCapabilityFieldsFromModel: (
        caps: Record<string, unknown> | undefined,
        modelType: string,
    ) => Array<{ field: string; options: CapabilityValue[] }>
    toCapabilityFieldLabel: (field: string) => string
    capabilityDefaults: Record<string, Record<string, CapabilityValue>>
    updateCapabilityDefault: (modelKey: string, field: string, value: CapabilityValue | null) => void
    parseBySample: (input: string, sample: CapabilityValue) => CapabilityValue
    workflowConcurrency: { analysis: number; image: number; video: number }
    handleWorkflowConcurrencyChange: (field: 'analysis' | 'image' | 'video', rawValue: string) => void
}

// ---------- helpers ----------
function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value)
}
function isCapabilityValue(value: unknown): value is CapabilityValue {
    return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
}

function resolveModel(
    field: DefaultModelField,
    modelType: ModelType,
    defaultModels: DefaultModelCardsProps['defaultModels'],
    getEnabledModelsByType: DefaultModelCardsProps['getEnabledModelsByType'],
    parseModelKey: DefaultModelCardsProps['parseModelKey'],
    encodeModelKey: DefaultModelCardsProps['encodeModelKey'],
) {
    const options = getEnabledModelsByType(modelType)
    const currentKey = defaultModels[field]
    const parsed = parseModelKey(currentKey)
    const normalizedKey = parsed ? encodeModelKey(parsed.provider, parsed.modelId) : ''
    const current = normalizedKey ? options.find((option) => option.modelKey === normalizedKey) ?? null : null
    return { options, normalizedKey, current }
}

function computeCapabilityFields(current: ModelOption | null, modelType: keyof ModelCapabilities) {
    if (!current || !current.capabilities) return [] as Array<{ field: string; options: CapabilityValue[] }>
    const namespace = current.capabilities[modelType]
    if (!isRecord(namespace)) return [] as Array<{ field: string; options: CapabilityValue[] }>
    // MusicCapabilities is Record<string, never>; without widening, Object.entries yields `never` values and breaks .every/.length.
    const namespaceRecord = namespace as Record<string, unknown>
    return Object.entries(namespaceRecord)
        .filter(([key, value]) => key.endsWith('Options') && Array.isArray(value) && value.every(isCapabilityValue) && value.length > 0)
        .map(([key, value]) => ({
            field: key.slice(0, -'Options'.length),
            options: value as CapabilityValue[],
        }))
}

// ---------- sub-components ----------

/** Smart model selector: ModelCapabilityDropdown for llm/image/video, native select for others */
function SmartSelector({
    field,
    modelType,
    options,
    normalizedKey,
    current,
    placeholder,
    locale,
    t,
    props,
}: {
    field: DefaultModelField
    modelType: ModelType
    options: ModelOption[]
    normalizedKey: string
    current: ModelOption | null
    placeholder: string
    locale: string
    t: (key: string) => string
    props: DefaultModelCardsProps
}) {
    const capabilityFields = computeCapabilityFields(current, modelType as keyof ModelCapabilities)

    if (modelType === 'video' || modelType === 'image' || modelType === 'llm') {
        return (
            <ModelCapabilityDropdown
                models={options.map((opt) => ({
                    value: opt.modelKey,
                    label: opt.name,
                    provider: opt.provider,
                    providerName: opt.providerName || props.getProviderDisplayName(opt.provider, locale),
                }))}
                value={normalizedKey || undefined}
                onModelChange={(newModelKey) => {
                    const newModel = options.find((opt) => opt.modelKey === newModelKey)
                    const newCapFields = props.extractCapabilityFieldsFromModel(
                        newModel?.capabilities as Record<string, unknown> | undefined,
                        modelType,
                    )
                    props.updateDefaultModel(field, newModelKey, newCapFields)
                }}
                capabilityFields={capabilityFields.map((d) => ({
                    ...d,
                    label: props.toCapabilityFieldLabel(d.field),
                }))}
                capabilityOverrides={
                    current
                        ? Object.fromEntries(
                            capabilityFields
                                .filter((d) => props.capabilityDefaults[current.modelKey]?.[d.field] !== undefined)
                                .map((d) => [d.field, props.capabilityDefaults[current.modelKey][d.field]])
                        )
                        : {}
                }
                onCapabilityChange={(capField, rawValue, sample) => {
                    if (!current) return
                    if (!rawValue) {
                        props.updateCapabilityDefault(current.modelKey, capField, null)
                        return
                    }
                    props.updateCapabilityDefault(current.modelKey, capField, props.parseBySample(rawValue, sample))
                }}
                placeholder={placeholder}
            />
        )
    }

    // Native select for audio / lipsync / voicedesign
    return (
        <div className="relative">
            <select
                value={normalizedKey}
                onChange={(event) => props.updateDefaultModel(field, event.target.value)}
                className="glass-input-base w-full appearance-none px-3 py-2 text-[13px] rounded-xl outline-none transition-all text-[var(--glass-text-primary)]"
            >
                <option value="">{placeholder}</option>
                {options.map((option, index) => (
                    <option key={`${option.modelKey}-${index}`} value={option.modelKey}>
                        {option.name} ({option.providerName || props.getProviderDisplayName(option.provider, locale)})
                    </option>
                ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[var(--glass-text-tertiary)]">
                <AppIcon name="chevronDown" className="h-4 w-4" />
            </div>
        </div>
    )
}

// ---------- functional test button ----------

type TestState = 'idle' | 'testing' | 'success' | 'error' | 'async'
type TestType = 'image' | 'video' | 'audio' | 'music'

const MODEL_TYPE_TO_TEST_TYPE: Partial<Record<ModelType, TestType>> = {
    image: 'image',
    video: 'video',
    audio: 'audio',
    music: 'music',
}

function FunctionalTestButton({
    t,
    modelType,
    modelKey,
    parseModelKey,
}: {
    t: (key: string) => string
    modelType: ModelType
    modelKey: string | undefined
    parseModelKey: DefaultModelCardsProps['parseModelKey']
}) {
    const testType = MODEL_TYPE_TO_TEST_TYPE[modelType]

    const [state, setState] = useState<TestState>('idle')
    const [message, setMessage] = useState('')
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)
    const [showPreviewModal, setShowPreviewModal] = useState(false)
    const abortRef = useRef<AbortController | null>(null)

    const handleTest = useCallback(async () => {
        if (!testType) return
        if (!modelKey) {
            setMessage(t('functionalTest.noModel'))
            setState('error')
            return
        }

        const parsed = parseModelKey(modelKey)
        if (!parsed) {
            setMessage(t('functionalTest.noModel'))
            setState('error')
            return
        }

        abortRef.current?.abort()
        const controller = new AbortController()
        abortRef.current = controller

        setState('testing')
        setMessage('')
        setPreviewUrl(null)
        setShowPreviewModal(false)

        try {
            const resp = await fetch('/api/user/api-config/test-generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type: testType,
                    provider: parsed.provider,
                    modelId: parsed.modelId,
                }),
                signal: controller.signal,
            })
            const data = await resp.json()
            if (controller.signal.aborted) return

            if (data.success) {
                const seconds = ((data.durationMs || 0) / 1000).toFixed(1)
                if (data.async) {
                    setState('async')
                    setMessage(t('functionalTest.asyncSubmitted') + ` (${seconds}s)`)
                } else {
                    setState('success')
                    setMessage(`${t('functionalTest.success')} (${seconds}s)`)
                }
                if (data.preview) setPreviewUrl(data.preview)
            } else {
                setState('error')
                const seconds = data.durationMs ? ` (${(data.durationMs / 1000).toFixed(1)}s)` : ''
                setMessage((data.error || t('functionalTest.failed')) + seconds)
            }
        } catch (err) {
            if (controller.signal.aborted) return
            setState('error')
            setMessage(err instanceof Error ? err.message : t('functionalTest.failed'))
        }
    }, [modelKey, parseModelKey, testType, t])

    if (!testType) return null

    const stateColors: Record<TestState, string> = {
        idle: 'text-[var(--glass-text-tertiary)] hover:text-[var(--glass-text-secondary)] border-[var(--glass-stroke-base)] hover:border-[var(--glass-text-tertiary)]',
        testing: 'text-blue-500 border-blue-500/30 cursor-wait',
        success: 'text-emerald-600 border-emerald-500/30',
        async: 'text-amber-600 border-amber-500/30',
        error: 'text-red-500 border-red-500/30',
    }

    return (
        <div className="mt-2 flex flex-col gap-2">
            <div className="flex items-center gap-2 flex-wrap">
                <button
                    type="button"
                    onClick={handleTest}
                    disabled={state === 'testing'}
                    title={t('functionalTest.tooltip')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-lg border transition-all ${stateColors[state]}`}
                >
                    {state === 'testing' ? (
                        <>
                            <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            {t('functionalTest.testing')}
                        </>
                    ) : (
                        <>
                            <AppIcon name="bolt" className="w-3 h-3" />
                            {t('functionalTest.button')}
                        </>
                    )}
                </button>
                {message && (
                    <span className={`text-[11px] leading-tight ${state === 'success' || state === 'async' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400'}`}>
                        {message}
                    </span>
                )}
            </div>
            {previewUrl && state === 'success' && (
                <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={previewUrl}
                        alt={t('functionalTest.imagePreview')}
                        className="w-20 h-20 object-cover rounded-lg border border-[var(--glass-stroke-base)] cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={() => setShowPreviewModal(true)}
                    />
                    {showPreviewModal && (
                        <ImagePreviewModal
                            imageUrl={previewUrl}
                            onClose={() => setShowPreviewModal(false)}
                        />
                    )}
                </>
            )}
        </div>
    )
}

// ---------- main component ----------

export function DefaultModelCards(allProps: DefaultModelCardsProps) {
    const {
        t,
        defaultModels,
        getEnabledModelsByType,
        parseModelKey,
        encodeModelKey,
        getProviderDisplayName,
        locale,
        updateDefaultModel,
        extractCapabilityFieldsFromModel,
        workflowConcurrency,
        handleWorkflowConcurrencyChange,
    } = allProps

    // Pipeline unified override state
    const [pipelineGlobalKey, setPipelineGlobalKey] = useState('')
    const [pipelineGlobalCapOverrides, setPipelineGlobalCapOverrides] = useState<Record<string, CapabilityValue>>({})
    const pipelineGlobalOptions = getEnabledModelsByType('image')
    const pipelineGlobalCurrent = pipelineGlobalOptions.find((opt) => opt.modelKey === pipelineGlobalKey) ?? null
    const pipelineGlobalCapFields = computeCapabilityFields(pipelineGlobalCurrent, 'image')

    const handlePipelineGlobalChange = useCallback((newModelKey: string) => {
        setPipelineGlobalKey(newModelKey)
        setPipelineGlobalCapOverrides({})
        if (newModelKey) {
            const pipelineFields = ['characterModel', 'locationModel', 'storyboardModel', 'editModel']
            const newModel = pipelineGlobalOptions.find((opt) => opt.modelKey === newModelKey)
            const newCapFields = extractCapabilityFieldsFromModel(
                newModel?.capabilities as Record<string, unknown> | undefined,
                'image',
            )
            allProps.batchUpdateDefaultModels(pipelineFields, newModelKey, newCapFields)
        }
    }, [pipelineGlobalOptions, extractCapabilityFieldsFromModel, allProps])

    const handlePipelineGlobalCapChange = useCallback((field: string, rawValue: string, sample: CapabilityValue) => {
        if (!pipelineGlobalCurrent) return
        const parsed = allProps.parseBySample(rawValue, sample)
        setPipelineGlobalCapOverrides((prev) => ({ ...prev, [field]: parsed }))
        // Batch update all 4 pipeline fields
        const pipelineFields = ['characterModel', 'locationModel', 'storyboardModel', 'editModel']
        for (const pField of pipelineFields) {
            allProps.updateCapabilityDefault(pipelineGlobalCurrent.modelKey, field, parsed)
            // Also update each individual pipeline model's capability if they share the same model
            const resolvedField = defaultModels[pField as DefaultModelField]
            if (resolvedField === pipelineGlobalCurrent.modelKey) {
                allProps.updateCapabilityDefault(resolvedField, field, parsed)
            }
        }
    }, [pipelineGlobalCurrent, allProps, defaultModels])

    // Resolve all models
    const textModel = resolveModel('analysisModel', 'llm', defaultModels, getEnabledModelsByType, parseModelKey, encodeModelKey)
    const storyboardLlmModel = resolveModel('storyboardLlmModel', 'llm', defaultModels, getEnabledModelsByType, parseModelKey, encodeModelKey)
    const videoModel = resolveModel('videoModel', 'video', defaultModels, getEnabledModelsByType, parseModelKey, encodeModelKey)
    const audioModel = resolveModel('audioModel', 'audio', defaultModels, getEnabledModelsByType, parseModelKey, encodeModelKey)
    const lipsyncModel = resolveModel('lipSyncModel', 'lipsync', defaultModels, getEnabledModelsByType, parseModelKey, encodeModelKey)
    const voiceDesignModel = resolveModel('voiceDesignModel', 'voicedesign', defaultModels, getEnabledModelsByType, parseModelKey, encodeModelKey)
    const musicDesignModel = resolveModel('musicDesignModel', 'music', defaultModels, getEnabledModelsByType, parseModelKey, encodeModelKey)

    const pipelineItems: Array<{
        field: DefaultModelField
        modelType: ModelType
        titleKey: string
        icon: AppIconName
    }> = [
            { field: 'characterModel', modelType: 'image', titleKey: 'defaultModelSection.pipelineCharacter', icon: 'user' },
            { field: 'locationModel', modelType: 'image', titleKey: 'defaultModelSection.pipelineLocation', icon: 'image' },
            { field: 'storyboardModel', modelType: 'image', titleKey: 'defaultModelSection.pipelineStoryboard', icon: 'film' },
            { field: 'editModel', modelType: 'image', titleKey: 'defaultModelSection.pipelineEdit', icon: 'edit' },
        ]

    return (
        <div className="p-8 rounded-3xl bg-[var(--glass-bg-base)] shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] relative overflow-hidden">
            {/* Background glow effects */}
            <div className="absolute -top-40 -right-40 w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-purple-500/10 rounded-full blur-[100px] pointer-events-none" />

            <div className="relative z-10">
                {/* Header */}
                <div className="mb-8">
                    <div className="flex items-center gap-2.5 mb-1">
                        <span className="glass-surface-soft inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--glass-text-secondary)]">
                            <AppIcon name="settingsHex" className="w-4 h-4" />
                        </span>
                        <h2 className="text-xl font-bold text-[var(--glass-text-primary)]">{t('defaultModels')}</h2>
                    </div>
                    <p className="text-[13px] text-[var(--glass-text-secondary)] ml-[38px]">{t('defaultModel.hint')}</p>
                </div>

                {/* ===== Section 1: Core Foundation ===== */}
                <h3 className="text-[17px] font-bold text-[var(--glass-text-primary)] mb-5 flex items-center gap-2">
                    <AppIcon name="bolt" className="w-5 h-5 text-blue-500" />
                    {t('defaultModelSection.coreFoundation')}
                </h3>
                <div className="flex flex-col md:flex-row gap-4 mb-8">
                    {/* Text Model Card */}
                    <div className="flex-1 glass-surface p-4 rounded-2xl border border-[var(--glass-stroke-base)] hover:border-blue-500/30 transition-colors shadow-sm bg-gradient-to-br from-[var(--glass-bg-surface)] to-transparent">
                        <div className="flex items-start justify-between mb-2">
                            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                                <AppIcon name="fileText" className="w-4 h-4 text-blue-500" />
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-medium text-[var(--glass-text-secondary)] whitespace-nowrap">
                                    {t('workflowConcurrency.analysis')}
                                </span>
                                <input
                                    type="number"
                                    min={1}
                                    step={1}
                                    value={workflowConcurrency.analysis}
                                    onChange={(event) => handleWorkflowConcurrencyChange('analysis', event.target.value)}
                                    className="glass-input-base h-6 w-12 px-1.5 py-0 text-[11px]"
                                />
                            </div>
                        </div>
                        <h4 className="text-[14px] font-bold text-[var(--glass-text-primary)] mb-0.5">{t('defaultModelSection.coreTextTitle')}</h4>
                        <p className="text-[11px] text-[var(--glass-text-tertiary)] mb-3">{t('defaultModelDesc.analysisModel')}</p>
                        <SmartSelector
                            field="analysisModel" modelType="llm"
                            options={textModel.options} normalizedKey={textModel.normalizedKey} current={textModel.current}
                            placeholder={t('defaultModelSection.corePlaceholder')}
                            locale={locale} t={t} props={allProps}
                        />
                    </div>

                    {/* Storyboard LLM Card */}
                    <div className="flex-1 glass-surface p-4 rounded-2xl border border-[var(--glass-stroke-base)] hover:border-amber-500/30 transition-colors shadow-sm bg-gradient-to-br from-[var(--glass-bg-surface)] to-transparent">
                        <div className="flex items-start justify-between mb-2">
                            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
                                <AppIcon name="film" className="w-4 h-4 text-amber-500" />
                            </div>
                        </div>
                        <h4 className="text-[14px] font-bold text-[var(--glass-text-primary)] mb-0.5">{t('defaultModelSection.coreStoryboardLlmTitle')}</h4>
                        <p className="text-[11px] text-[var(--glass-text-tertiary)] mb-3">{t('defaultModelDesc.storyboardLlmModel')}</p>
                        <SmartSelector
                            field="storyboardLlmModel" modelType="llm"
                            options={storyboardLlmModel.options} normalizedKey={storyboardLlmModel.normalizedKey} current={storyboardLlmModel.current}
                            placeholder={t('defaultModelSection.extPlaceholder')}
                            locale={locale} t={t} props={allProps}
                        />
                    </div>

                    {/* Video Model Card */}
                    <div className="flex-1 glass-surface p-4 rounded-2xl border border-[var(--glass-stroke-base)] hover:border-purple-500/30 transition-colors shadow-sm bg-gradient-to-br from-[var(--glass-bg-surface)] to-transparent">
                    <div className="flex items-start justify-between mb-2">
                        <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center">
                            <AppIcon name="clapperboard" className="w-4 h-4 text-purple-500" />
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-medium text-[var(--glass-text-secondary)] whitespace-nowrap">
                                {t('workflowConcurrency.video')}
                            </span>
                            <input
                                type="number"
                                min={1}
                                step={1}
                                value={workflowConcurrency.video}
                                onChange={(event) => handleWorkflowConcurrencyChange('video', event.target.value)}
                                className="glass-input-base h-6 w-12 px-1.5 py-0 text-[11px]"
                            />
                        </div>
                    </div>
                        <h4 className="text-[14px] font-bold text-[var(--glass-text-primary)] mb-0.5">{t('defaultModelSection.coreVideoTitle')}</h4>
                        <p className="text-[11px] text-[var(--glass-text-tertiary)] mb-3">{t('defaultModelDesc.videoModel')}</p>
                        <SmartSelector
                            field="videoModel" modelType="video"
                            options={videoModel.options} normalizedKey={videoModel.normalizedKey} current={videoModel.current}
                            placeholder={t('defaultModelSection.corePlaceholder')}
                            locale={locale} t={t} props={allProps}
                        />
                        <FunctionalTestButton t={t} modelType="video" modelKey={videoModel.normalizedKey} parseModelKey={parseModelKey} />
                    </div>
                </div>


                {/* ===== Section 2: Global Image Model Config ===== */}
                <div className="mb-5 flex items-center justify-between gap-3">
                    <h3 className="text-[17px] font-bold text-[var(--glass-text-primary)] flex items-center gap-2">
                        <AppIcon name="sparklesAlt" className="w-5 h-5 text-indigo-500" />
                        {t('defaultModelSection.creativePipeline')}
                    </h3>
                    <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-medium text-[var(--glass-text-secondary)] whitespace-nowrap">
                            {t('workflowConcurrency.image')}
                        </span>
                        <input
                            type="number"
                            min={1}
                            step={1}
                            value={workflowConcurrency.image}
                            onChange={(event) => handleWorkflowConcurrencyChange('image', event.target.value)}
                            className="glass-input-base h-6 w-12 px-1.5 py-0 text-[11px]"
                        />
                    </div>
                </div>
                <div className="glass-surface p-6 rounded-3xl border border-indigo-500/20 bg-indigo-500/[0.02] shadow-sm mb-8">
                    <div className="flex items-start gap-2 mb-4 px-3 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400">
                        <AppIcon name="alert" className="w-4 h-4 shrink-0 mt-0.5" />
                        <span className="text-[12px] leading-relaxed">{t('imageModelTip')}</span>
                    </div>
                    {/* Batch config header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-6 border-b border-indigo-500/10">
                        <div>
                            <div className="text-[14px] font-semibold text-[var(--glass-text-primary)]">{t('defaultModelSection.unifiedOverride')}</div>
                            <div className="text-[12px] text-[var(--glass-text-tertiary)] mt-0.5">{t('defaultModelSection.unifiedOverrideHint')}</div>
                        </div>
                        <div className="w-full sm:w-[280px]">
                            <ModelCapabilityDropdown
                                models={pipelineGlobalOptions.map((opt) => ({
                                    value: opt.modelKey,
                                    label: opt.name,
                                    provider: opt.provider,
                                    providerName: opt.providerName || getProviderDisplayName(opt.provider, locale),
                                }))}
                                value={pipelineGlobalKey || undefined}
                                onModelChange={handlePipelineGlobalChange}
                                capabilityFields={pipelineGlobalCapFields.map((d) => ({
                                    ...d,
                                    label: allProps.toCapabilityFieldLabel(d.field),
                                }))}
                                capabilityOverrides={pipelineGlobalCapOverrides}
                                onCapabilityChange={handlePipelineGlobalCapChange}
                                placeholder={t('defaultModelSection.unifiedOverridePlaceholder')}
                            />
                        </div>
                    </div>

                    {/* 4 pipeline nodes */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {pipelineItems.map((item) => {
                            const resolved = resolveModel(item.field, item.modelType, defaultModels, getEnabledModelsByType, parseModelKey, encodeModelKey)
                            return (
                                <div key={item.field} className="glass-surface p-4 rounded-2xl shadow-sm bg-gradient-to-br from-[var(--glass-bg-surface)] to-transparent flex flex-col gap-3">
                                    <div className="flex items-center gap-2 mb-1">
                                        <AppIcon name={item.icon} className="w-4 h-4 text-[var(--glass-text-tertiary)]" />
                                        <span className="text-[13px] font-semibold text-[var(--glass-text-secondary)]">{t(item.titleKey)}</span>
                                    </div>
                                    <SmartSelector
                                        field={item.field} modelType={item.modelType}
                                        options={resolved.options} normalizedKey={resolved.normalizedKey} current={resolved.current}
                                        placeholder={t('defaultModelSection.followUnified')}
                                        locale={locale} t={t} props={allProps}
                                    />
                                    <FunctionalTestButton t={t} modelType={item.modelType} modelKey={resolved.normalizedKey} parseModelKey={parseModelKey} />
                                </div>
                            )
                        })}
                    </div>
                </div>

                {/* ===== Section 3: Extensions ===== */}
                <h3 className="text-[17px] font-bold text-[var(--glass-text-primary)] mb-5 flex items-center gap-2">
                    <AppIcon name="cube" className="w-5 h-5 text-emerald-500" />
                    {t('defaultModelSection.extensions')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {/* Lip Sync */}
                    <div className="glass-surface p-5 rounded-2xl shadow-sm bg-gradient-to-br from-[var(--glass-bg-surface)] to-transparent">
                        <h4 className="text-[13px] font-semibold text-[var(--glass-text-primary)] mb-4">{t('defaultModelSection.extLipSync')}</h4>
                        <SmartSelector
                            field="lipSyncModel" modelType="lipsync"
                            options={lipsyncModel.options} normalizedKey={lipsyncModel.normalizedKey} current={lipsyncModel.current}
                            placeholder={t('defaultModelSection.extPlaceholder')}
                            locale={locale} t={t} props={allProps}
                        />
                    </div>
                    {/* TTS */}
                    <div className="glass-surface p-5 rounded-2xl shadow-sm bg-gradient-to-br from-[var(--glass-bg-surface)] to-transparent">
                        <h4 className="text-[13px] font-semibold text-[var(--glass-text-primary)] mb-4">{t('defaultModelSection.extTTS')}</h4>
                        <SmartSelector
                            field="audioModel" modelType="audio"
                            options={audioModel.options} normalizedKey={audioModel.normalizedKey} current={audioModel.current}
                            placeholder={t('defaultModelSection.extPlaceholder')}
                            locale={locale} t={t} props={allProps}
                        />
                        <FunctionalTestButton t={t} modelType="audio" modelKey={audioModel.normalizedKey} parseModelKey={parseModelKey} />
                    </div>
                    {/* Voice Design */}
                    <div className="glass-surface p-5 rounded-2xl shadow-sm bg-gradient-to-br from-[var(--glass-bg-surface)] to-transparent">
                        <h4 className="text-[13px] font-semibold text-[var(--glass-text-primary)] mb-4">{t('defaultModelSection.extVoiceDesign')}</h4>
                        <SmartSelector
                            field="voiceDesignModel" modelType="voicedesign"
                            options={voiceDesignModel.options} normalizedKey={voiceDesignModel.normalizedKey} current={voiceDesignModel.current}
                            placeholder={t('defaultModelSection.extPlaceholder')}
                            locale={locale} t={t} props={allProps}
                        />
                    </div>
                    {/* Music Design */}
                    <div className="glass-surface p-5 rounded-2xl shadow-sm bg-gradient-to-br from-[var(--glass-bg-surface)] to-transparent">
                        <h4 className="text-[13px] font-semibold text-[var(--glass-text-primary)] mb-4">{t('defaultModelSection.extMusicDesign')}</h4>
                        <SmartSelector
                            field="musicDesignModel" modelType="music"
                            options={musicDesignModel.options} normalizedKey={musicDesignModel.normalizedKey} current={musicDesignModel.current}
                            placeholder={t('defaultModelSection.extPlaceholder')}
                            locale={locale} t={t} props={allProps}
                        />
                        <FunctionalTestButton t={t} modelType="music" modelKey={musicDesignModel.normalizedKey} parseModelKey={parseModelKey} />
                    </div>
                </div>
            </div>
        </div>
    )
}

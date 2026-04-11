'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

interface PromptMeta {
  promptId: string
  group: string
  labelZh: string
  labelEn: string
  variableKeys: string[]
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface UsePromptOverridesReturn {
  catalog: PromptMeta[]
  overrides: Record<string, string>
  defaults: Record<string, Record<string, string>>
  loading: boolean
  saveStatus: SaveStatus
  updateOverride: (key: string, value: string) => void
  removeOverride: (key: string) => void
  resetAll: () => void
  fetchDefault: (promptId: string) => Promise<Record<string, string>>
}

export function usePromptOverrides(): UsePromptOverridesReturn {
  const [catalog, setCatalog] = useState<PromptMeta[]>([])
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const [defaults, setDefaults] = useState<Record<string, Record<string, string>>>({})
  const [loading, setLoading] = useState(true)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingOverridesRef = useRef<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const resp = await fetch('/api/user/prompt-overrides')
        const data = await resp.json()
        if (cancelled) return
        if (data.success) {
          setCatalog(data.catalog || [])
          setOverrides(data.overrides || {})
          pendingOverridesRef.current = data.overrides || {}
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  const debouncedSave = useCallback((newOverrides: Record<string, string>) => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(async () => {
      setSaveStatus('saving')
      try {
        const resp = await fetch('/api/user/prompt-overrides', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ overrides: newOverrides }),
        })
        const data = await resp.json()
        if (data.success) {
          setSaveStatus('saved')
          setTimeout(() => setSaveStatus('idle'), 2000)
        } else {
          setSaveStatus('error')
        }
      } catch {
        setSaveStatus('error')
      }
    }, 1000)
  }, [])

  const updateOverride = useCallback((key: string, value: string) => {
    const trimmed = value.trim()
    const next = { ...pendingOverridesRef.current }
    if (trimmed) {
      next[key] = trimmed
    } else {
      delete next[key]
    }
    pendingOverridesRef.current = next
    setOverrides({ ...next })
    debouncedSave(next)
  }, [debouncedSave])

  const removeOverride = useCallback((key: string) => {
    const next = { ...pendingOverridesRef.current }
    delete next[key]
    pendingOverridesRef.current = next
    setOverrides({ ...next })
    debouncedSave(next)
  }, [debouncedSave])

  const resetAll = useCallback(() => {
    pendingOverridesRef.current = {}
    setOverrides({})
    debouncedSave({})
  }, [debouncedSave])

  const fetchDefault = useCallback(async (promptId: string): Promise<Record<string, string>> => {
    if (defaults[promptId]) return defaults[promptId]
    try {
      const resp = await fetch(`/api/user/prompt-overrides/${encodeURIComponent(promptId)}/default`)
      const data = await resp.json()
      if (data.success && data.templates) {
        setDefaults((prev) => ({ ...prev, [promptId]: data.templates }))
        return data.templates
      }
    } catch { /* ignore */ }
    return {}
  }, [defaults])

  return {
    catalog,
    overrides,
    defaults,
    loading,
    saveStatus,
    updateOverride,
    removeOverride,
    resetAll,
    fetchDefault,
  }
}

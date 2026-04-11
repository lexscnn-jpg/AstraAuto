'use client'

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { SSEEvent } from '@/lib/task/types'

export type GlobalTask = {
  taskId: string
  projectId: string
  projectName?: string
  taskType: string
  targetType: string
  targetId: string
  episodeId?: string | null
  status: 'queued' | 'processing' | 'paused'
  progress: number | null
  updatedAt: string
}

interface GlobalTaskContextValue {
  tasks: GlobalTask[]
  isConnected: boolean
}

const GlobalTaskContext = createContext<GlobalTaskContextValue>({
  tasks: [],
  isConnected: false,
})

export function GlobalTaskProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<GlobalTask[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const eventSourceRef = useRef<EventSource | null>(null)

  useEffect(() => {
    const es = new EventSource('/api/sse/global')
    eventSourceRef.current = es

    es.onopen = () => setIsConnected(true)
    es.onerror = () => setIsConnected(false)

    es.addEventListener('task.lifecycle', (e) => {
      try {
        const event: SSEEvent = JSON.parse(e.data)
        setTasks(prev => {
          const payload = event.payload || {}
          const lifecycleType = payload.lifecycleType as string

          if (lifecycleType === 'task.completed' || lifecycleType === 'task.failed') {
            return prev.filter(t => t.taskId !== event.taskId)
          }

          const existing = prev.find(t => t.taskId === event.taskId)
          const progress = typeof payload.progress === 'number' ? payload.progress : null

          if (existing) {
            return prev.map(t => t.taskId === event.taskId ? {
              ...t,
              status: lifecycleType === 'task.paused' ? 'paused' as const :
                      lifecycleType === 'task.processing' ? 'processing' as const : t.status,
              progress,
              updatedAt: event.ts,
            } : t)
          }

          return [...prev, {
            taskId: event.taskId,
            projectId: event.projectId,
            taskType: event.taskType || '',
            targetType: event.targetType || '',
            targetId: event.targetId || '',
            episodeId: event.episodeId,
            status: lifecycleType === 'task.processing' ? 'processing' as const : 'queued' as const,
            progress,
            updatedAt: event.ts,
          }]
        })
      } catch {}
    })

    es.addEventListener('heartbeat', () => {
      setIsConnected(true)
    })

    return () => {
      es.close()
      eventSourceRef.current = null
    }
  }, [])

  const value = useMemo(() => ({ tasks, isConnected }), [tasks, isConnected])

  return (
    <GlobalTaskContext.Provider value={value}>
      {children}
    </GlobalTaskContext.Provider>
  )
}

export function useGlobalTasks() {
  return useContext(GlobalTaskContext)
}

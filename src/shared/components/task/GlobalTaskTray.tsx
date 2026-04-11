'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useLocale } from 'next-intl'
import { useGlobalTasks } from '@/contexts/GlobalTaskContext'
import { AppIcon } from '@/components/ui/icons'
import Link from 'next/link'

export default function GlobalTaskTray() {
  const t = useTranslations('common')
  const locale = useLocale()
  const { tasks, isConnected } = useGlobalTasks()
  const [expanded, setExpanded] = useState(false)

  if (tasks.length === 0) return null

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="fixed right-6 bottom-6 z-[200] flex items-center gap-2 rounded-2xl bg-zinc-900/95 border border-zinc-700/50 px-4 py-3 text-sm font-medium text-zinc-100 shadow-lg backdrop-blur-sm"
      >
        <AppIcon name="loader" className="h-4 w-4 animate-spin text-blue-400" />
        <span>{tasks.length} {t('globalTasks.activeTasks')}</span>
      </button>
    )
  }

  return (
    <div className="fixed right-6 bottom-6 z-[200] w-80 max-h-96 overflow-y-auto rounded-2xl bg-zinc-900/95 border border-zinc-700/50 shadow-xl backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-zinc-700/50 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-zinc-100">{t('globalTasks.title')}</span>
          <span className={`h-2 w-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`} />
        </div>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <AppIcon name="chevronDown" className="h-4 w-4" />
        </button>
      </div>
      <div className="divide-y divide-zinc-700/30">
        {tasks.map((task) => (
          <Link
            key={task.taskId}
            href={`/${locale}/workspace/${task.projectId}`}
            className="flex items-center gap-3 px-4 py-3 hover:bg-zinc-800/60 transition-colors"
          >
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-zinc-200 truncate">
                {task.taskType.replace(/_/g, ' ')}
              </div>
              <div className="text-[10px] text-zinc-500 truncate">
                {task.projectId.slice(0, 8)}…
              </div>
            </div>
            <div className="flex items-center gap-2">
              {task.status === 'paused' ? (
                <AppIcon name="pause" className="h-3.5 w-3.5 text-yellow-400" />
              ) : (
                <AppIcon name="loader" className="h-3.5 w-3.5 animate-spin text-blue-400" />
              )}
              {task.progress != null && (
                <span className="text-[10px] text-zinc-400 tabular-nums">
                  {Math.round(task.progress * 100)}%
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

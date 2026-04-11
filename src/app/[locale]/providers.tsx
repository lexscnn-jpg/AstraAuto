'use client'

import { SessionProvider } from "next-auth/react"
import { ToastProvider } from "@/contexts/ToastContext"
import { QueryProvider } from "@/components/providers/QueryProvider"
import { GlobalTaskProvider } from "@/contexts/GlobalTaskContext"
import GlobalTaskTray from "@/shared/components/task/GlobalTaskTray"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider
      refetchOnWindowFocus={false}
      refetchInterval={0}
    >
      <QueryProvider>
        <ToastProvider>
          <GlobalTaskProvider>
            {children}
            <GlobalTaskTray />
          </GlobalTaskProvider>
        </ToastProvider>
      </QueryProvider>
    </SessionProvider>
  )
}

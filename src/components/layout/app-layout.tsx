'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { Sidebar } from './sidebar'
import { Header } from './header'
import { useAppStore } from '@/stores/app-store'
import { DashboardModule } from '@/components/modules/dashboard'
import { LeadsModule } from '@/components/modules/leads-module'
import { StudentsModule } from '@/components/modules/students-module'
import { ApplicationsModule } from '@/components/modules/applications-module'
import { UniversitiesModule } from '@/components/modules/universities-module'
import { DocumentsModule } from '@/components/modules/documents-module'
import { CommunicationsModule } from '@/components/modules/communications-module'
import { FinanceModule } from '@/components/modules/finance-module'
import { TasksModule } from '@/components/modules/tasks-module'
import { EventsModule } from '@/components/modules/events-module'
import { ReportsModule } from '@/components/modules/reports-module'
import { SettingsModule } from '@/components/modules/settings-module'
import { TeamModule } from '@/components/modules/team-module'

const moduleMap: Record<string, React.ComponentType> = {
  dashboard: DashboardModule,
  leads: LeadsModule,
  students: StudentsModule,
  applications: ApplicationsModule,
  universities: UniversitiesModule,
  documents: DocumentsModule,
  communications: CommunicationsModule,
  finance: FinanceModule,
  tasks: TasksModule,
  events: EventsModule,
  reports: ReportsModule,
  team: TeamModule,
  settings: SettingsModule,
}

export function AppLayout() {
  const { activeModule } = useAppStore()
  const ActiveModule = moduleMap[activeModule] || DashboardModule

  return (
    <div className="min-h-screen bg-gray-50/50 dark:bg-gray-950">
      <Sidebar />
      <div className="lg:pl-64">
        <Header />
        <main className="p-4 sm:p-6 lg:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeModule}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
            >
              <ActiveModule />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}

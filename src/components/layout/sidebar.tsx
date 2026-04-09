'use client'

import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  FileText,
  Building,
  Folder,
  MessageSquare,
  DollarSign,
  CheckSquare,
  Calendar,
  BarChart3,
  Settings,
  X,
  ChevronDown,
  UserCog,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/stores/app-store'
import { useAuthStore } from '@/stores/auth-store'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useState } from 'react'

interface NavItem {
  id: string
  label: string
  icon: React.ElementType
  badge?: number
  badgeColor?: string
  adminOnly?: boolean
  roles?: string[]  // if set, only visible to these roles
}

interface NavGroup {
  group: string
  items: NavItem[]
}

const navigation: NavGroup[] = [
  {
    group: 'Main',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'leads', label: 'Leads', icon: Users },
      { id: 'students', label: 'Students', icon: GraduationCap },
      { id: 'applications', label: 'Applications', icon: FileText },
      { id: 'universities', label: 'Universities', icon: Building },
    ],
  },
  {
    group: 'Operations',
    items: [
      { id: 'documents', label: 'Documents', icon: Folder },
      { id: 'communications', label: 'Communications', icon: MessageSquare },
      { id: 'finance', label: 'Finance', icon: DollarSign, roles: ['Admin', 'Senior Counselor', 'Finance'] },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare },
      { id: 'events', label: 'Events', icon: Calendar },
    ],
  },
  {
    group: 'Analytics',
    items: [
      { id: 'reports', label: 'Reports', icon: BarChart3, roles: ['Admin', 'Senior Counselor', 'Finance'] },
    ],
  },
  {
    group: 'System',
    items: [
      { id: 'team', label: 'Team', icon: UserCog, adminOnly: true },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
]

interface SidebarProps {
  className?: string
}

export function Sidebar({ className }: SidebarProps) {
  const { activeModule, setActiveModule, sidebarOpen, setSidebarOpen } =
    useAppStore()
  const { user } = useAuthStore()
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})

  const handleNavClick = (id: string) => {
    setActiveModule(id)
    setSidebarOpen(false)
  }

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [group]: !prev[group] }))
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-gray-950 border-r border-border">
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 px-6 border-b border-border shrink-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 shadow-sm">
          <GraduationCap className="h-5 w-5 text-white" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-bold tracking-tight">EduGlobal</span>
          <span className="text-[10px] text-muted-foreground uppercase tracking-widest">
            CRM
          </span>
        </div>
        {/* Mobile close button */}
        <button
          onClick={() => setSidebarOpen(false)}
          className="ml-auto lg:hidden p-1 rounded-md hover:bg-muted transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {navigation.map((group) => {
          const visibleItems = group.items.filter((item) => {
            // Skip if adminOnly and user doesn't have admin/senior role
            if (item.adminOnly && user?.role !== 'Admin' && user?.role !== 'Senior Counselor') return false
            // Skip if roles is set and user's role not in the list
            if (item.roles && user?.role && !item.roles.includes(user.role)) return false
            return true
          })
          if (visibleItems.length === 0) return null
          return (
          <div key={group.group} className="space-y-1">
            <button
              onClick={() => toggleGroup(group.group)}
              className="flex w-full items-center justify-between px-3 mb-2"
            >
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.group}
              </span>
              <ChevronDown
                className={cn(
                  'h-3 w-3 text-muted-foreground transition-transform',
                  collapsedGroups[group.group] && '-rotate-90'
                )}
              />
            </button>
            {!collapsedGroups[group.group] && (
              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon
                  const isActive = activeModule === item.id
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavClick(item.id)}
                      className={cn(
                        'w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                        isActive
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 shadow-sm'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4.5 w-4.5 shrink-0',
                          isActive
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-muted-foreground'
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <Badge
                          className={cn(
                            'ml-auto h-5 min-w-5 px-1.5 text-[10px] font-semibold text-white',
                            item.badgeColor || 'bg-emerald-500'
                          )}
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          )
        })}
      </nav>

      {/* User section */}
      <div className="border-t border-border p-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-semibold text-xs shrink-0">
            {user?.name
              ? user.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2)
              : 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {user?.name || 'User'}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {user?.role || 'Unknown'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:z-40 lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/50 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="fixed inset-y-0 left-0 z-50 w-64 lg:hidden"
            >
              {sidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}

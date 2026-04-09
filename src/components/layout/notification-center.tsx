'use client'

import { Bell, Check, CheckCheck, Info, AlertTriangle, XCircle, CheckCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAppStore, type Notification } from '@/stores/app-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'

interface NotificationCenterProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const typeConfig = {
  info: {
    icon: Info,
    bgClass: 'bg-sky-100 dark:bg-sky-950/50',
    iconClass: 'text-sky-600 dark:text-sky-400',
  },
  warning: {
    icon: AlertTriangle,
    bgClass: 'bg-amber-100 dark:bg-amber-950/50',
    iconClass: 'text-amber-600 dark:text-amber-400',
  },
  error: {
    icon: XCircle,
    bgClass: 'bg-red-100 dark:bg-red-950/50',
    iconClass: 'text-red-600 dark:text-red-400',
  },
  success: {
    icon: CheckCircle,
    bgClass: 'bg-emerald-100 dark:bg-emerald-950/50',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
  },
}

function NotificationItem({
  notification,
  onMarkAsRead,
}: {
  notification: Notification
  onMarkAsRead: (id: string) => void
}) {
  const config = typeConfig[notification.type]
  const Icon = config.icon
  const timeAgo = getTimeAgo(notification.createdAt)

  return (
    <div
      className={cn(
        'flex gap-3 p-3 rounded-lg transition-colors hover:bg-muted/50 cursor-pointer',
        !notification.read && 'bg-emerald-50/50 dark:bg-emerald-950/20'
      )}
      onClick={() => !notification.read && onMarkAsRead(notification.id)}
    >
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          config.bgClass
        )}
      >
        <Icon className={cn('h-4 w-4', config.iconClass)} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p
            className={cn(
              'text-sm font-medium truncate',
              !notification.read && 'text-foreground',
              notification.read && 'text-muted-foreground'
            )}
          >
            {notification.title}
          </p>
          {!notification.read && (
            <div className="h-2 w-2 rounded-full bg-emerald-500 shrink-0 mt-1.5" />
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
          {notification.message}
        </p>
        <p className="text-[11px] text-muted-foreground mt-1">{timeAgo}</p>
      </div>
    </div>
  )
}

function getTimeAgo(dateString: string): string {
  const now = Date.now()
  const date = new Date(dateString).getTime()
  const diff = now - date

  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`
  return new Date(dateString).toLocaleDateString()
}

export function NotificationCenter({ open, onOpenChange }: NotificationCenterProps) {
  const { notifications, unreadCount, markAsRead, markAllAsRead } =
    useAppStore()

  return (
    <div className="relative">
      <button
        onClick={() => onOpenChange(!open)}
        className="relative p-2 rounded-lg hover:bg-muted transition-colors"
      >
        <Bell className="h-5 w-5 text-muted-foreground" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => onOpenChange(false)}
          />
          <div className="absolute right-0 top-full mt-2 z-50 w-80 sm:w-96 rounded-xl border bg-white dark:bg-gray-900 shadow-xl animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold">Notifications</h3>
                {unreadCount > 0 && (
                  <Badge
                    variant="secondary"
                    className="text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                  >
                    {unreadCount} new
                  </Badge>
                )}
              </div>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                  onClick={markAllAsRead}
                >
                  <CheckCheck className="h-3.5 w-3.5 mr-1" />
                  Mark all read
                </Button>
              )}
            </div>
            <ScrollArea className="max-h-96">
              <div className="p-2 space-y-1">
                {notifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                    <Bell className="h-8 w-8 mb-2" />
                    <p className="text-sm">No notifications</p>
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <NotificationItem
                      key={notification.id}
                      notification={notification}
                      onMarkAsRead={markAsRead}
                    />
                  ))
                )}
              </div>
            </ScrollArea>
          </div>
        </>
      )}
    </div>
  )
}

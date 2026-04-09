'use client'

import { motion } from 'framer-motion'
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

interface StatCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  trend?: {
    value: number
    isPositive: boolean
  }
  description?: string
  iconColor?: string
  iconBg?: string
}

export function StatCard({
  title,
  value,
  icon: Icon,
  trend,
  description,
  iconColor = 'text-emerald-600',
  iconBg = 'bg-emerald-50 dark:bg-emerald-950/50',
}: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="border-0 shadow-sm hover:shadow-md transition-shadow">
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                {title}
              </p>
              <motion.p
                className="text-3xl font-bold tracking-tight"
                key={String(value)}
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
              >
                {value}
              </motion.p>
              {(trend || description) && (
                <div className="flex items-center gap-2">
                  {trend && (
                    <span
                      className={`inline-flex items-center text-xs font-medium ${
                        trend.isPositive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {trend.isPositive ? (
                        <TrendingUp className="h-3.5 w-3.5 mr-0.5" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5 mr-0.5" />
                      )}
                      {Math.abs(trend.value)}%
                    </span>
                  )}
                  {description && (
                    <span className="text-xs text-muted-foreground">
                      {description}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-xl ${iconBg}`}
            >
              <Icon className={`h-6 w-6 ${iconColor}`} />
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

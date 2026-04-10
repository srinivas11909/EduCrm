'use client'

import { useQuery } from '@tanstack/react-query'
import { LayoutDashboard, Users, FileText, GraduationCap, DollarSign, CheckSquare, ArrowUpRight, AlertTriangle } from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts'

const apiCall = async (url: string) => {
  const token = useAuthStore.getState().token
  const headers: Record<string, string> = {}
  if (token && token !== 'cookie-auth') {
    headers['Authorization'] = `Bearer ${token}`
  }
  const res = await fetch(url, { headers })
  if (!res.ok) throw new Error('API Error')
  return res.json()
}

const SOURCE_COLORS: Record<string, string> = {
  'Walk-in': '#d97706',
  'Website': '#059669',
  'Referral': '#7c3aed',
  'Social': '#dc2626',
  'Event': '#0891b2',
}

const STATUS_COLORS: Record<string, string> = {
  'New': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  'Contacted': 'bg-sky-100 text-sky-700 border-sky-200',
  'Interested': 'bg-amber-100 text-amber-700 border-amber-200',
  'Assessment': 'bg-violet-100 text-violet-700 border-violet-200',
  'Enrolled': 'bg-emerald-100 text-emerald-800 border-emerald-300',
  'Dropped': 'bg-red-100 text-red-700 border-red-200',
}

const fallbackMonthlyData = [
  { month: 'Jan', leads: 28, apps: 12, enrolled: 5 },
  { month: 'Feb', leads: 35, apps: 18, enrolled: 8 },
  { month: 'Mar', leads: 42, apps: 22, enrolled: 10 },
  { month: 'Apr', leads: 38, apps: 25, enrolled: 12 },
  { month: 'May', leads: 50, apps: 30, enrolled: 15 },
  { month: 'Jun', leads: 45, apps: 28, enrolled: 13 },
]

export function DashboardModule() {
  const user = useAuthStore((s) => s.user)
  const { setActiveModule } = useAppStore()

  const userRole = user?.role || ''
  const canViewFinancials = userRole === 'Admin' || userRole === 'Senior Counselor' || userRole === 'Finance'
  const isViewer = userRole === 'Viewer'

  const roleGreeting: Record<string, string> = {
    Admin: "Here's your business overview.",
    'Senior Counselor': "Here's your team's overview.",
    Counselor: "Here's your personal dashboard.",
    Finance: "Here's your financial overview.",
    Viewer: "Here's your dashboard.",
  }
  const greeting = roleGreeting[userRole] || "Here's your dashboard."

  const { data: dashboard, isLoading: dashLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiCall('/api/reports/dashboard'),
  })

  const { data: pipeline } = useQuery({
    queryKey: ['pipeline'],
    queryFn: () => apiCall('/api/leads/pipeline'),
  })

  const { data: recentLeadsData } = useQuery({
    queryKey: ['recent-leads'],
    queryFn: () => apiCall('/api/leads?page=1&limit=5'),
  })

  const { data: overdueData } = useQuery({
    queryKey: ['overdue-tasks'],
    queryFn: () => apiCall('/api/tasks/overdue'),
  })

  const kpi = dashboard?.data || dashboard || {}
  const leads = recentLeadsData?.data || []
  const overdueTasks = overdueData?.data || overdueData || []
  const funnelData = pipeline?.data?.statusCounts || pipeline?.statusCounts || {}

  // Build source data from pipeline
  const sourceData = pipeline?.data?.sourceCounts || pipeline?.sourceCounts || []
  const pieData = sourceData.length > 0
    ? sourceData.map((s: { source: string; count: number }) => ({
        name: s.source,
        value: s.count,
        color: SOURCE_COLORS[s.source] || '#6b7280',
      }))
    : [
        { name: 'Website', value: 35, color: '#059669' },
        { name: 'Social Media', value: 25, color: '#d97706' },
        { name: 'Referral', value: 20, color: '#7c3aed' },
        { name: 'Walk-in', value: 12, color: '#dc2626' },
        { name: 'Events', value: 8, color: '#0891b2' },
      ]

  const userName = user?.name || 'User'

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Welcome back, ${userName}! ${greeting}`}
        icon={LayoutDashboard}
      />

      {/* Overdue Tasks Alert */}
      {overdueTasks.length > 0 && (
        <Card className="border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-red-100 dark:bg-red-900/50 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-red-800 dark:text-red-200">
                {overdueTasks.length} Overdue Task{overdueTasks.length > 1 ? 's' : ''}
              </p>
              <p className="text-xs text-red-600 dark:text-red-400 truncate">
                {overdueTasks.slice(0, 2).map((t: { title: string }) => t.title).join(', ')}
                {overdueTasks.length > 2 && ` and ${overdueTasks.length - 2} more`}
              </p>
            </div>
            <Button variant="outline" size="sm" className="border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50"
              onClick={() => setActiveModule('tasks')}>
              View Tasks
            </Button>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {dashLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="border-0 shadow-sm">
              <CardContent className="p-6">
                <Skeleton className="h-4 w-24 mb-3" />
                <Skeleton className="h-8 w-16 mb-2" />
                <Skeleton className="h-3 w-20" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <StatCard
              title="Total Leads"
              value={kpi.totalLeads || 0}
              icon={Users}
              description={`${funnelData['New'] || 0} new this week`}
              iconColor="text-amber-600"
              iconBg="bg-amber-50 dark:bg-amber-950/50"
            />
            <StatCard
              title="Active Students"
              value={kpi.activeStudents || 0}
              icon={GraduationCap}
              description={kpi.totalStudents ? `of ${kpi.totalStudents} total` : 'enrolled'}
              iconColor="text-emerald-600"
              iconBg="bg-emerald-50 dark:bg-emerald-950/50"
            />
            <StatCard
              title="Applications"
              value={kpi.activeApplications || kpi.totalApplications || 0}
              icon={FileText}
              description="in progress"
              iconColor="text-sky-600"
              iconBg="bg-sky-50 dark:bg-sky-950/50"
            />
            {canViewFinancials && (
              <StatCard
                title="Revenue"
                value={kpi.totalRevenue ? `$${(kpi.totalRevenue / 1000).toFixed(1)}K` : '$0'}
                icon={DollarSign}
                description={kpi.pendingCommissions ? `$${(kpi.pendingCommissions / 1000).toFixed(1)}K pending` : 'collected'}
                iconColor="text-violet-600"
                iconBg="bg-violet-50 dark:bg-violet-950/50"
              />
            )}
          </>
        )}
      </div>

      {/* Lead Pipeline Summary */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
        {[
          { key: 'New', label: 'New', color: 'bg-emerald-500' },
          { key: 'Contacted', label: 'Contacted', color: 'bg-sky-500' },
          { key: 'Interested', label: 'Interested', color: 'bg-amber-500' },
          { key: 'Assessment', label: 'Assessment', color: 'bg-violet-500' },
          { key: 'Enrolled', label: 'Enrolled', color: 'bg-emerald-600' },
          { key: 'Dropped', label: 'Dropped', color: 'bg-red-500' },
        ].map((item) => (
          <Card
            key={item.key}
            className="border-0 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => setActiveModule('leads')}
          >
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`h-2.5 w-2.5 rounded-full ${item.color} shrink-0`} />
              <div>
                <p className="text-xl font-bold">{(funnelData as Record<string, number>)[item.key] || 0}</p>
                <p className="text-xs text-muted-foreground">{item.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Lead Pipeline Trend</CardTitle>
            <CardDescription>Monthly leads, applications, and enrollments</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fallbackMonthlyData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="leads" fill="#d97706" radius={[4, 4, 0, 0]} name="Leads" />
                  <Bar dataKey="apps" fill="#059669" radius={[4, 4, 0, 0]} name="Applications" />
                  <Bar dataKey="enrolled" fill="#7c3aed" radius={[4, 4, 0, 0]} name="Enrolled" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Lead Sources</CardTitle>
            <CardDescription>Distribution by channel</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {pieData.map((entry: { color: string }, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-2">
              {pieData.map((item: { name: string; value: number; color: string }) => (
                <div key={item.name} className="flex items-center gap-2 text-xs">
                  <div
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-muted-foreground truncate">{item.name}</span>
                  <span className="font-medium ml-auto">{item.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent leads */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Recent Leads</CardTitle>
              <CardDescription>Latest leads added to the system</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveModule('leads')}
            >
              View All
              <ArrowUpRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {leads.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No leads yet. Click &quot;Add Lead&quot; to get started.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="pb-3 text-left text-xs font-medium text-muted-foreground uppercase">Name</th>
                    <th className="pb-3 text-left text-xs font-medium text-muted-foreground uppercase hidden sm:table-cell">Phone</th>
                    <th className="pb-3 text-left text-xs font-medium text-muted-foreground uppercase hidden md:table-cell">Source</th>
                    <th className="pb-3 text-left text-xs font-medium text-muted-foreground uppercase">Status</th>
                    <th className="pb-3 text-left text-xs font-medium text-muted-foreground uppercase hidden sm:table-cell">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.slice(0, 5).map((lead: { id: string; firstName: string; lastName: string; email: string; phone: string; source: string; status: string; createdAt: string }) => (
                    <tr key={lead.id} className="border-b border-border/50 last:border-0 hover:bg-muted/50 transition-colors cursor-pointer"
                      onClick={() => setActiveModule('leads')}>
                      <td className="py-3">
                        <p className="text-sm font-medium">{lead.firstName} {lead.lastName}</p>
                        <p className="text-xs text-muted-foreground">{lead.email}</p>
                      </td>
                      <td className="py-3 text-sm text-muted-foreground hidden sm:table-cell">{lead.phone}</td>
                      <td className="py-3 text-sm text-muted-foreground hidden md:table-cell">{lead.source}</td>
                      <td className="py-3">
                        <Badge
                          variant="outline"
                          className={`text-xs ${STATUS_COLORS[lead.status] || 'bg-gray-100 text-gray-700 border-gray-200'}`}
                        >
                          {lead.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-xs text-muted-foreground hidden sm:table-cell">
                        {lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

'use client'

import { useState, useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart3, Download, Users, GraduationCap, FileText,
  DollarSign, TrendingUp, ArrowUpDown, Calendar,
  Filter,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts'
import { apiGet } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

// ─── Types ───────────────────────────────────────────────────────────────────

interface DashboardData {
  leads: {
    total: number
    thisMonth: number
    lastMonth: number
    growth: string
    statusBreakdown: { status: string; _count: number }[]
    pipeline: { status: string; count: number }[]
  }
  students: { total: number; thisMonth: number }
  applications: { total: number; activeByStage: { stage: string; _count: number }[] }
  revenue: {
    thisMonth: number
    total: number
    commissionsExpected: number
    commissionsReceived: number
  }
  events: { total: number; upcoming: number }
  team: { total: number; active: number }
  tasks: { pending: number; overdue: number }
  recentConversions: number
  unreadNotifications: number
}

interface FunnelData {
  funnel: { status: string; count: number; percentage: string }[]
  sources: { source: string; count: number; percentage: string }[]
  conversionRate: string
  totalLeads: number
  convertedLeads: number
  totalStudents: number
  leadsByMonth: { month: string; count: number }[]
}

interface CounselorPerformance {
  counselorId: string
  counselorName: string
  role: string
  branch: string
  stats: {
    totalLeads: number
    convertedLeads: number
    droppedLeads: number
    activeLeads: number
    conversionRate: string
    totalCommunications: number
    completedTasks: number
    pendingTasks: number
    overdueTasks: number
    applicationsCount: number
    enrolledCount: number
  }
}

interface RevenueData {
  totalPaymentRevenue: number
  totalCommissionRevenue: number
  totalRevenue: number
  expectedCommissions: number
  pendingCommissions: number
  totalTransactions: number
  revenueByType: { type: string; revenue: number }[]
  monthlyRevenue: { month: string; payments: number; commissions: number }[]
  revenueByCounselor: { counselorId: string; counselorName: string; revenue: number }[]
}

interface CountryData {
  countryPopularity: { country: string; applicationCount: number; universities: number }[]
  courseLevelPopularity: { level: string; count: number }[]
  topUniversities: {
    universityId: string
    universityName: string
    country: string
    city: string
    applicationCount: number
  }[]
  preferredCountries: { country: string; studentCount: number }[]
}

// ─── Constants ───────────────────────────────────────────────────────────────

const DATE_PRESETS = [
  { label: 'All Time', value: 'all' },
  { label: 'This Month', value: 'thisMonth' },
  { label: 'Last Month', value: 'lastMonth' },
  { label: 'Last 3 Months', value: 'last3Months' },
  { label: 'This Year', value: 'thisYear' },
] as const

const CHART_COLORS = ['#059669', '#d97706', '#7c3aed', '#dc2626', '#0891b2', '#ea580c', '#4f46e5', '#be185d']

const FUNNEL_ORDER = ['New', 'Contacted', 'Follow-up', 'Interested', 'Converted']

const tooltipStyle = {
  backgroundColor: 'hsl(var(--popover))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '8px',
  fontSize: '12px',
}

function getDateRange(preset: string): { startDate?: string; endDate?: string } {
  const now = new Date()
  if (preset === 'all') return {}
  if (preset === 'thisMonth') {
    return {
      startDate: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
    }
  }
  if (preset === 'lastMonth') {
    return {
      startDate: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString(),
      endDate: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).toISOString(),
    }
  }
  if (preset === 'last3Months') {
    return {
      startDate: new Date(now.getFullYear(), now.getMonth() - 3, 1).toISOString(),
    }
  }
  if (preset === 'thisYear') {
    return {
      startDate: new Date(now.getFullYear(), 0, 1).toISOString(),
    }
  }
  return {}
}

function formatCurrency(amount: number): string {
  if (amount >= 100000) return `$${(amount / 1000).toFixed(0)}K`
  if (amount >= 1000) return `$${(amount / 1000).toFixed(1)}K`
  return `$${amount.toFixed(0)}`
}

function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const csvContent = [
    headers.join(','),
    ...rows.map((r) => r.map((v) => `"${v}"`).join(',')),
  ].join('\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${filename}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
  toast.success(`Exported ${filename}.csv`)
}

// ─── Component ───────────────────────────────────────────────────────────────

export function ReportsModule() {
  const [datePreset, setDatePreset] = useState('all')
  const dateParams = getDateRange(datePreset)

  // ─── Role checks ──────────────────────────────────────────────────
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.role === 'Admin'
  const isSenior = user?.role === 'Senior Counselor'
  const isFinance = user?.role === 'Finance'
  const canViewFinancials = isAdmin || isSenior || isFinance
  const canExport = isAdmin || isSenior || isFinance

  // ─── Queries ─────────────────────────────────────────────────────────

  const dashboardQuery = useQuery({
    queryKey: ['reports-dashboard'],
    queryFn: () => apiGet<{ data: DashboardData }>('/api/reports/dashboard'),
  })

  const funnelQuery = useQuery({
    queryKey: ['reports-funnel', datePreset],
    queryFn: () =>
      apiGet<{ data: FunnelData }>('/api/reports/lead-funnel', {
        ...(dateParams.startDate ? { startDate: dateParams.startDate.split('T')[0] } : {}),
        ...(dateParams.endDate ? { endDate: dateParams.endDate.split('T')[0] } : {}),
      }),
  })

  const counselorQuery = useQuery({
    queryKey: ['reports-counselor', datePreset],
    queryFn: () =>
      apiGet<{ data: CounselorPerformance[] }>('/api/reports/counselor-performance', {
        ...(dateParams.startDate ? { startDate: dateParams.startDate.split('T')[0] } : {}),
        ...(dateParams.endDate ? { endDate: dateParams.endDate.split('T')[0] } : {}),
      }),
  })

  const revenueQuery = useQuery({
    queryKey: ['reports-revenue', datePreset],
    queryFn: () =>
      apiGet<{ data: RevenueData }>('/api/reports/revenue', {
        ...(dateParams.startDate ? { startDate: dateParams.startDate.split('T')[0] } : {}),
        ...(dateParams.endDate ? { endDate: dateParams.endDate.split('T')[0] } : {}),
      }),
  })

  const countryQuery = useQuery({
    queryKey: ['reports-country', datePreset],
    queryFn: () =>
      apiGet<{ data: CountryData }>('/api/reports/country-popularity'),
  })

  // ─── Derived data ───────────────────────────────────────────────────

  const dashboard = dashboardQuery.data?.data
  const funnel = funnelQuery.data?.data
  const counselors = counselorQuery.data?.data || []
  const revenue = revenueQuery.data?.data
  const country = countryQuery.data?.data

  const funnelChartData = useMemo(() => {
    if (!funnel?.funnel) return []
    return FUNNEL_ORDER.map((status) => {
      const item = funnel.funnel.find((f) => f.status === status)
      return {
        status,
        count: item?.count || 0,
        percentage: parseFloat(item?.percentage || '0'),
      }
    })
  }, [funnel])

  const sourceChartData = useMemo(() => {
    if (!funnel?.sources) return []
    return funnel.sources
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
      .map((s, i) => ({
        source: s.source,
        value: s.count,
        color: CHART_COLORS[i % CHART_COLORS.length],
      }))
  }, [funnel])

  const monthlyRevenueData = useMemo(() => {
    if (!revenue?.monthlyRevenue) return []
    return revenue.monthlyRevenue.map((m) => ({
      month: m.month,
      Fees: m.payments,
      Commissions: m.commissions,
    }))
  }, [revenue])

  const countryChartData = useMemo(() => {
    if (!country?.countryPopularity) return []
    return country.countryPopularity.slice(0, 8)
  }, [country])

  const courseLevelData = useMemo(() => {
    if (!country?.courseLevelPopularity) return []
    return country.courseLevelPopularity.slice(0, 6)
  }, [country])

  const conversionRate = funnel?.conversionRate
    ? parseFloat(funnel.conversionRate)
    : 0

  // ─── Export handlers ────────────────────────────────────────────────

  const exportFunnel = useCallback(() => {
    if (!funnel) return
    downloadCSV(
      'lead-funnel',
      ['Status', 'Count', 'Percentage'],
      funnel.funnel.map((f) => [f.status, f.count, f.percentage + '%'])
    )
  }, [funnel])

  const exportCounselors = useCallback(() => {
    if (!counselors.length) return
    downloadCSV(
      'counselor-performance',
      ['Counselor', 'Branch', 'Total Leads', 'Converted', 'Conversion Rate', 'Applications', 'Active Students'],
      counselors.map((c) => [
        c.counselorName,
        c.branch,
        c.stats.totalLeads,
        c.stats.convertedLeads,
        c.stats.conversionRate + '%',
        c.stats.applicationsCount,
        c.stats.activeLeads,
      ])
    )
  }, [counselors])

  const exportRevenue = useCallback(() => {
    if (!revenue) return
    downloadCSV(
      'revenue-report',
      ['Month', 'Fees Collected', 'Commissions Earned'],
      revenue.monthlyRevenue.map((m) => [m.month, m.payments, m.commissions])
    )
  }, [revenue])

  const exportCountry = useCallback(() => {
    if (!country) return
    downloadCSV(
      'country-popularity',
      ['Country', 'Applications', 'Universities'],
      country.countryPopularity.map((c) => [c.country, c.applicationCount, c.universities])
    )
  }, [country])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Analytics and insights for your business"
        icon={BarChart3}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Reports' }]}
        actions={
          <div className="flex gap-2 items-center">
            <Select value={datePreset} onValueChange={setDatePreset}>
              <SelectTrigger className="h-9 w-[150px]">
                <Calendar className="h-3.5 w-3.5 mr-1" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DATE_PRESETS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      {/* ═══ KPI Summary Row ═══ */}
      {dashboardQuery.isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : dashboard ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <StatCard
            title="Total Leads"
            value={dashboard.leads.total}
            icon={Users}
            trend={{
              value: parseFloat(dashboard.leads.growth),
              isPositive: parseFloat(dashboard.leads.growth) >= 0,
            }}
            description="vs last month"
            iconColor="text-amber-600"
            iconBg="bg-amber-50 dark:bg-amber-950/50"
          />
          <StatCard
            title="Active Students"
            value={dashboard.students.total}
            icon={GraduationCap}
            trend={{
              value: dashboard.students.thisMonth > 0 ? 8 : 0,
              isPositive: true,
            }}
            description={`${dashboard.students.thisMonth} new this month`}
            iconColor="text-emerald-600"
            iconBg="bg-emerald-50 dark:bg-emerald-950/50"
          />
          <StatCard
            title="Applications"
            value={dashboard.applications.total}
            icon={FileText}
            iconColor="text-sky-600"
            iconBg="bg-sky-50 dark:bg-sky-950/50"
            description="in progress"
          />
          <StatCard
            title="Conversion Rate"
            value={`${conversionRate}%`}
            icon={TrendingUp}
            iconColor="text-violet-600"
            iconBg="bg-violet-50 dark:bg-violet-950/50"
            description={`${funnel?.convertedLeads ?? 0} of ${funnel?.totalLeads ?? 0} leads`}
          />
          <StatCard
            title="Total Revenue"
            value={formatCurrency(dashboard.revenue.total)}
            icon={DollarSign}
            iconColor="text-emerald-600"
            iconBg="bg-emerald-50 dark:bg-emerald-950/50"
            description={`$${dashboard.revenue.thisMonth.toLocaleString()} this month`}
          />
          <StatCard
            title="Pending Commissions"
            value={formatCurrency(dashboard.revenue.commissionsExpected - dashboard.revenue.commissionsReceived)}
            icon={DollarSign}
            iconColor="text-amber-600"
            iconBg="bg-amber-50 dark:bg-amber-950/50"
            description="expected"
          />
        </div>
      ) : null}

      {/* ═══ Charts Row: Lead Funnel + Sources ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lead Funnel */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold">Lead Conversion Funnel</CardTitle>
                <CardDescription>New → Contacted → Follow-up → Interested → Converted</CardDescription>
              </div>
              {canExport && (
              <Button variant="outline" size="sm" className="text-xs" onClick={exportFunnel}>
                <Download className="h-3.5 w-3.5 mr-1" />
                Export
              </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {funnelQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : funnelChartData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                No funnel data available
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={funnelChartData} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis
                      type="category"
                      dataKey="status"
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                      width={80}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: number, _name: string, props: { payload: { percentage: number } }) => [
                        `${value} (${props.payload.percentage}%)`,
                        'Leads',
                      ]}
                    />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} name="Leads">
                      {funnelChartData.map((_, i) => (
                        <Cell
                          key={`funnel-${i}`}
                          fill={CHART_COLORS[i % CHART_COLORS.length]}
                          fillOpacity={1 - i * 0.15}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Lead Sources Pie */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Lead Sources</CardTitle>
            <CardDescription>Distribution by acquisition channel</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {funnelQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : sourceChartData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                No source data available
              </div>
            ) : (
              <>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={sourceChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {sourceChartData.map((entry, i) => (
                          <Cell key={`cell-${i}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {sourceChartData.map((item) => (
                    <div key={item.source} className="flex items-center gap-2 text-xs">
                      <div
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-muted-foreground truncate">{item.source}</span>
                      <span className="font-medium ml-auto">{item.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ═══ Counselor Performance Table ═══ */}
      {canViewFinancials && (
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Counselor Performance</CardTitle>
              <CardDescription>Sorted by conversion rate (highest first)</CardDescription>
            </div>
            <Button variant="outline" size="sm" className="text-xs" onClick={exportCounselors}>
              <Download className="h-3.5 w-3.5 mr-1" />
              Export
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {counselorQuery.isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : counselors.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No counselor performance data
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Counselor</TableHead>
                      <TableHead className="text-xs hidden sm:table-cell">Branch</TableHead>
                      <TableHead className="text-xs text-right">Total Leads</TableHead>
                      <TableHead className="text-xs text-right">Converted</TableHead>
                      <TableHead className="text-xs text-right">Conversion %</TableHead>
                      <TableHead className="text-xs text-right hidden md:table-cell">Applications</TableHead>
                      <TableHead className="text-xs text-right hidden lg:table-cell">Active Students</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {counselors.map((c) => {
                      const rate = parseFloat(c.stats.conversionRate)
                      return (
                        <TableRow key={c.counselorId}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="h-8 w-8 rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                                {c.counselorName.split(' ').map((n) => n[0]).join('')}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-medium truncate">{c.counselorName}</p>
                                <Badge variant="secondary" className="text-[10px]">{c.role}</Badge>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground hidden sm:table-cell">
                            {c.branch}
                          </TableCell>
                          <TableCell className="text-sm text-right">{c.stats.totalLeads}</TableCell>
                          <TableCell className="text-sm text-right">{c.stats.convertedLeads}</TableCell>
                          <TableCell className="text-right">
                            <Badge
                              variant="outline"
                              className={`text-xs ${
                                rate >= 20
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : rate >= 10
                                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                              }`}
                            >
                              {c.stats.conversionRate}%
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-right hidden md:table-cell">
                            {c.stats.applicationsCount}
                          </TableCell>
                          <TableCell className="text-sm text-right hidden lg:table-cell">
                            {c.stats.activeLeads}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      )}
      {/* ═══ Revenue Chart ═══ */}
      {canViewFinancials && (
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Monthly Revenue</CardTitle>
              <CardDescription>Fees collected vs commissions earned</CardDescription>
            </div>
            <Button variant="outline" size="sm" className="text-xs" onClick={exportRevenue}>
              <Download className="h-3.5 w-3.5 mr-1" />
              Export
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {revenueQuery.isLoading ? (
            <Skeleton className="h-72 w-full" />
          ) : monthlyRevenueData.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-muted-foreground">
              No revenue data available
            </div>
          ) : (
            <>
              {/* Revenue summary pills */}
              <div className="flex flex-wrap gap-3 mb-4">
                <div className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 px-3 py-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  <span className="text-xs font-medium">Total Revenue:</span>
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(revenue?.totalRevenue ?? 0)}
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  <span className="text-xs font-medium">Pending Commissions:</span>
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                    {formatCurrency(revenue?.pendingCommissions ?? 0)}
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-sky-50 dark:bg-sky-950/30 px-3 py-1.5">
                  <span className="text-xs font-medium">Transactions:</span>
                  <span className="text-xs font-bold">{revenue?.totalTransactions ?? 0}</span>
                </div>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyRevenueData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                    />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                      tickFormatter={(v) => formatCurrency(v)}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: number) => [formatCurrency(value)]}
                    />
                    <Bar dataKey="Fees" fill="#059669" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Commissions" fill="#d97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </CardContent>
      </Card>
      )}

      {/* ═══ Country Popularity + Course Levels ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Country Popularity */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold">Country Popularity</CardTitle>
                <CardDescription>Application count by destination country</CardDescription>
              </div>
              {canExport && (
              <Button variant="outline" size="sm" className="text-xs" onClick={exportCountry}>
                <Download className="h-3.5 w-3.5 mr-1" />
                Export
              </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {countryQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : countryChartData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                No country data available
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={countryChartData} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis
                      type="category"
                      dataKey="country"
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                      width={90}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="applicationCount" radius={[0, 6, 6, 0]} name="Applications">
                      {countryChartData.map((_, i) => (
                        <Cell key={`country-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Course Level Popularity */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Course Levels</CardTitle>
            <CardDescription>Distribution by academic level</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {countryQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : courseLevelData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                No course level data available
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={courseLevelData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="level"
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                    />
                    <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]} name="Courses">
                      {courseLevelData.map((_, i) => (
                        <Cell key={`level-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ═══ Top Universities ═══ */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold">Top Universities</CardTitle>
          <CardDescription>Most popular universities by application count</CardDescription>
        </CardHeader>
        <CardContent>
          {countryQuery.isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : !country?.topUniversities?.length ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No university data available
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">#</TableHead>
                      <TableHead className="text-xs">University</TableHead>
                      <TableHead className="text-xs hidden sm:table-cell">Country</TableHead>
                      <TableHead className="text-xs hidden md:table-cell">City</TableHead>
                      <TableHead className="text-xs text-right">Applications</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {country.topUniversities.slice(0, 10).map((uni, i) => (
                      <TableRow key={uni.universityId}>
                        <TableCell className="text-sm font-medium text-muted-foreground">
                          {i + 1}
                        </TableCell>
                        <TableCell className="text-sm font-medium">{uni.universityName}</TableCell>
                        <TableCell className="text-sm text-muted-foreground hidden sm:table-cell">
                          {uni.country}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground hidden md:table-cell">
                          {uni.city}
                        </TableCell>
                        <TableCell className="text-sm text-right">
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              i < 3
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : ''
                            }`}
                          >
                            {uni.applicationCount}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

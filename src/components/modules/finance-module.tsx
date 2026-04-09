'use client'

import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  DollarSign, Plus, TrendingUp, CreditCard, Banknote, Download,
  Eye, Trash2, CalendarDays, CheckCircle, Clock, AlertTriangle,
  ChevronDown, ChevronUp,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

// ─── Types ───────────────────────────────────────────────────────────
interface Payment {
  id: string
  studentId: string
  type: string
  amount: number
  currency: string
  status: string
  dueDate: string | null
  paidDate: string | null
  paidAmount: number
  invoiceNumber: string | null
  notes: string | null
  createdAt: string
  student: { id: string; firstName: string; lastName: string; email?: string } | null
}

interface Commission {
  id: string
  applicationId: string
  universityId: string
  studentId: string
  commissionType: string
  expectedAmount: number
  receivedAmount: number
  currency: string
  status: string
  expectedDate: string | null
  receivedDate: string | null
  invoiceNumber: string | null
  notes: string | null
  createdAt: string
  university: { id: string; name: string; country: string } | null
  student: { id: string; firstName: string; lastName: string } | null
  application: { id: string; stage: string; course: { name: string } | null } | null
}

interface FinanceSummary {
  payments: {
    totalAmount: number
    totalPaid: number
    totalOutstanding: number
    totalCount: number
    byStatus: { status: string; amount: number; paid: number; count: number }[]
    byType: { type: string; amount: number; paid: number; count: number }[]
  }
  commissions: {
    totalExpected: number
    totalReceived: number
    totalPending: number
    totalCount: number
    byStatus: { status: string; expected: number; received: number; count: number }[]
  }
  outstandingPayments: { id: string; amount: number; dueDate: string; student: { firstName: string; lastName: string } }[]
  monthlyRevenue: { month: string; revenue: number }[]
}

interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
}

// ─── Helpers ─────────────────────────────────────────────────────────
const PAYMENT_STATUS_STYLE: Record<string, string> = {
  Paid: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  Pending: 'bg-amber-100 text-amber-700 border-amber-200',
  Overdue: 'bg-red-100 text-red-700 border-red-200',
  'Partially Paid': 'bg-sky-100 text-sky-700 border-sky-200',
}

const COMMISSION_STATUS_STYLE: Record<string, string> = {
  Received: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  Expected: 'bg-amber-100 text-amber-700 border-amber-200',
  Partial: 'bg-sky-100 text-sky-700 border-sky-200',
  Cancelled: 'bg-gray-100 text-gray-500 border-gray-200',
}

function formatCurrency(amount: number, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function getCommissionAgeColor(expectedDate: string | null): string {
  if (!expectedDate) return ''
  const days = Math.floor((Date.now() - new Date(expectedDate).getTime()) / (1000 * 60 * 60 * 24))
  if (days > 90) return 'border-l-4 border-l-red-500 bg-red-50/50 dark:bg-red-950/20'
  if (days > 60) return 'border-l-4 border-l-amber-500 bg-amber-50/50 dark:bg-amber-950/20'
  if (days > 30) return 'border-l-4 border-l-yellow-500 bg-yellow-50/50 dark:bg-yellow-950/20'
  return ''
}

// ─── Component ───────────────────────────────────────────────────────
export function FinanceModule() {
  const queryClient = useQueryClient()

  // ─── Role checks ──────────────────────────────────────────────────
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.role === 'Admin'
  const isSenior = user?.role === 'Senior Counselor'
  const isFinance = user?.role === 'Finance'
  const canManageFinance = isAdmin || isSenior || isFinance
  const canDeleteFinance = isAdmin || isSenior

  // States
  const [paymentPage, setPaymentPage] = useState(1)
  const [commissionPage, setCommissionPage] = useState(1)
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('__all__')
  const [paymentTypeFilter, setPaymentTypeFilter] = useState('__all__')
  const [commissionStatusFilter, setCommissionStatusFilter] = useState('__all__')

  // Dialogs
  const [showAddPayment, setShowAddPayment] = useState(false)
  const [showCommissionDialog, setShowCommissionDialog] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null)
  const [selectedCommission, setSelectedCommission] = useState<Commission | null>(null)

  // Add payment form
  const [payStudentId, setPayStudentId] = useState('')
  const [payType, setPayType] = useState('Registration')
  const [payAmount, setPayAmount] = useState('')
  const [payCurrency, setPayCurrency] = useState('INR')
  const [payDueDate, setPayDueDate] = useState('')
  const [payNotes, setPayNotes] = useState('')
  const [payInvoiceNumber, setPayInvoiceNumber] = useState('')

  // Commission update form
  const [commReceivedAmount, setCommReceivedAmount] = useState('')
  const [commReceivedDate, setCommReceivedDate] = useState('')
  const [commStatus, setCommStatus] = useState('')

  // Fetch finance summary
  const { data: summaryData, isLoading: summaryLoading } = useQuery<{ data: FinanceSummary }>({
    queryKey: ['finance-summary'],
    queryFn: () => apiGet('/api/finance/summary'),
  })

  const summary = summaryData?.data

  // Fetch payments
  const { data: paymentsData, isLoading: paymentsLoading } = useQuery<PaginatedResponse<Payment>>({
    queryKey: ['payments', paymentPage, paymentStatusFilter, paymentTypeFilter],
    queryFn: () => {
      const params: Record<string, string> = { page: String(paymentPage), limit: '20' }
      if (paymentStatusFilter !== '__all__') params.status = paymentStatusFilter
      if (paymentTypeFilter !== '__all__') params.type = paymentTypeFilter
      return apiGet('/api/payments?' + new URLSearchParams(params).toString())
    },
  })

  // Fetch commissions
  const { data: commissionsData, isLoading: commissionsLoading } = useQuery<PaginatedResponse<Commission>>({
    queryKey: ['commissions', commissionPage, commissionStatusFilter],
    queryFn: () => {
      const params: Record<string, string> = { page: String(commissionPage), limit: '20' }
      if (commissionStatusFilter !== '__all__') params.status = commissionStatusFilter
      return apiGet('/api/commissions?' + new URLSearchParams(params).toString())
    },
  })

  // Fetch students for dropdown
  const { data: studentsData } = useQuery<PaginatedResponse<{ id: string; firstName: string; lastName: string }>>({
    queryKey: ['students-finance-dropdown'],
    queryFn: () => apiGet('/api/students?limit=100'),
  })

  // Create payment mutation
  const createPaymentMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost('/api/payments', body),
    onSuccess: () => {
      toast.success('Payment recorded successfully')
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      queryClient.invalidateQueries({ queryKey: ['finance-summary'] })
      setShowAddPayment(false)
      resetPaymentForm()
    },
    onError: () => toast.error('Failed to record payment'),
  })

  // Update commission mutation
  const updateCommissionMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => apiPut(`/api/commissions/${id}`, body),
    onSuccess: () => {
      toast.success('Commission updated')
      queryClient.invalidateQueries({ queryKey: ['commissions'] })
      queryClient.invalidateQueries({ queryKey: ['finance-summary'] })
      setShowCommissionDialog(false)
    },
    onError: () => toast.error('Failed to update commission'),
  })

  // Delete payment mutation
  const deletePaymentMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/payments/${id}`),
    onSuccess: () => {
      toast.success('Payment deleted')
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      queryClient.invalidateQueries({ queryKey: ['finance-summary'] })
      setShowDeleteDialog(false)
      setSelectedPayment(null)
    },
    onError: () => toast.error('Failed to delete payment'),
  })

  const resetPaymentForm = () => {
    setPayStudentId('')
    setPayType('Registration')
    setPayAmount('')
    setPayCurrency('INR')
    setPayDueDate('')
    setPayNotes('')
    setPayInvoiceNumber('')
  }

  const handleCreatePayment = useCallback(() => {
    if (!payStudentId || !payAmount) {
      toast.error('Student and amount are required')
      return
    }
    createPaymentMutation.mutate({
      studentId: payStudentId,
      type: payType,
      amount: parseFloat(payAmount),
      currency: payCurrency,
      dueDate: payDueDate || undefined,
      notes: payNotes || undefined,
      invoiceNumber: payInvoiceNumber || undefined,
    })
  }, [payStudentId, payType, payAmount, payCurrency, payDueDate, payNotes, payInvoiceNumber, createPaymentMutation])

  const handleUpdateCommission = useCallback(() => {
    if (!selectedCommission) return
    const body: Record<string, unknown> = {}
    if (commReceivedAmount) body.receivedAmount = parseFloat(commReceivedAmount)
    if (commReceivedDate) body.receivedDate = commReceivedDate
    if (commStatus) body.status = commStatus
    updateCommissionMutation.mutate({ id: selectedCommission.id, body })
  }, [selectedCommission, commReceivedAmount, commReceivedDate, commStatus, updateCommissionMutation])

  const openCommissionUpdate = (comm: Commission) => {
    setSelectedCommission(comm)
    setCommReceivedAmount(comm.receivedAmount ? String(comm.receivedAmount) : '')
    setCommReceivedDate(comm.receivedDate ? comm.receivedDate.split('T')[0] : '')
    setCommStatus(comm.status)
    setShowCommissionDialog(true)
  }

  // Revenue chart data
  const chartData = summary?.monthlyRevenue?.map((item) => ({
    month: new Date(item.month + '-01').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
    revenue: item.revenue,
  })) || []

  const paymentTotalPages = paymentsData ? Math.ceil(paymentsData.total / 20) : 1
  const commissionTotalPages = commissionsData ? Math.ceil(commissionsData.total / 20) : 1

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance"
        description="Track payments, commissions, and revenue"
        icon={DollarSign}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Finance' }]}
        actions={
          <div className="flex gap-2">
            {canManageFinance && (
              <Button variant="outline" size="sm" onClick={() => { resetPaymentForm(); setShowAddPayment(true) }} className="bg-emerald-600 hover:bg-emerald-700 text-white border-0">
                <Plus className="h-4 w-4 mr-1.5" />
                <span className="hidden sm:inline">Record Payment</span>
              </Button>
            )}
          </div>
        }
      />

      {/* Financial Summary Cards */}
      {summaryLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="border-0 shadow-sm">
              <CardContent className="p-4">
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-0 shadow-sm">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center shrink-0">
                <DollarSign className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Revenue</p>
                <p className="text-lg font-bold text-emerald-600">{formatCurrency(summary?.payments.totalPaid || 0)}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center shrink-0">
                <CreditCard className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Pending Payments</p>
                <p className="text-lg font-bold text-amber-600">{formatCurrency(summary?.payments.totalOutstanding || 0)}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-sky-100 dark:bg-sky-950/50 flex items-center justify-center shrink-0">
                <TrendingUp className="h-5 w-5 text-sky-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Expected Commissions</p>
                <p className="text-lg font-bold text-sky-600">{formatCurrency(summary?.commissions.totalPending || 0, 'USD')}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center shrink-0">
                <Banknote className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Received Commissions</p>
                <p className="text-lg font-bold text-emerald-600">{formatCurrency(summary?.commissions.totalReceived || 0, 'USD')}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs: Payments & Commissions */}
      <Tabs defaultValue="payments" className="space-y-4">
        <TabsList>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="commissions">Commissions</TabsTrigger>
          <TabsTrigger value="revenue">Revenue Chart</TabsTrigger>
        </TabsList>

        {/* ─── Payments Tab ─── */}
        <TabsContent value="payments" className="space-y-4">
          {/* Filters */}
          <Card className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <Select value={paymentStatusFilter} onValueChange={(v) => { setPaymentStatusFilter(v); setPaymentPage(1) }}>
                  <SelectTrigger className="h-9 w-full sm:w-[170px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Statuses</SelectItem>
                    <SelectItem value="Paid">Paid</SelectItem>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="Overdue">Overdue</SelectItem>
                    <SelectItem value="Partially Paid">Partially Paid</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={paymentTypeFilter} onValueChange={(v) => { setPaymentTypeFilter(v); setPaymentPage(1) }}>
                  <SelectTrigger className="h-9 w-full sm:w-[170px]">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Types</SelectItem>
                    <SelectItem value="Registration">Registration</SelectItem>
                    <SelectItem value="Service">Service Fee</SelectItem>
                    <SelectItem value="Tuition">Tuition</SelectItem>
                    <SelectItem value="Installment">Installment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Payments Table */}
          <Card className="border-0 shadow-sm">
            <CardContent className="p-0">
              {paymentsLoading ? (
                <div className="p-6 space-y-4">
                  {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : !paymentsData?.data?.length ? (
                <div className="p-12 text-center">
                  <CreditCard className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-medium">No payments found</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead>Student</TableHead>
                          <TableHead className="hidden sm:table-cell">Type</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead className="hidden md:table-cell">Currency</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="hidden lg:table-cell">Due Date</TableHead>
                          <TableHead className="hidden lg:table-cell">Paid Date</TableHead>
                          <TableHead className="hidden xl:table-cell">Invoice #</TableHead>
                          <TableHead className="w-[60px]"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paymentsData.data.map((payment) => (
                          <TableRow key={payment.id}>
                            <TableCell className="text-sm font-medium">
                              {payment.student ? `${payment.student.firstName} ${payment.student.lastName}` : '—'}
                            </TableCell>
                            <TableCell className="hidden sm:table-cell text-sm">{payment.type}</TableCell>
                            <TableCell className="text-sm font-semibold">{formatCurrency(payment.amount, payment.currency)}</TableCell>
                            <TableCell className="hidden md:table-cell text-sm text-muted-foreground">{payment.currency}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={`text-xs ${PAYMENT_STATUS_STYLE[payment.status] || ''}`}>
                                {payment.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{formatDate(payment.dueDate)}</TableCell>
                            <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{formatDate(payment.paidDate)}</TableCell>
                            <TableCell className="hidden xl:table-cell text-sm text-muted-foreground font-mono">{payment.invoiceNumber || '—'}</TableCell>
                            {canDeleteFinance && (
                              <TableCell>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => { setSelectedPayment(payment); setShowDeleteDialog(true) }}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  {paymentTotalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t">
                      <span className="text-sm text-muted-foreground">
                        {((paymentPage - 1) * 20) + 1}–{Math.min(paymentPage * 20, paymentsData.total)} of {paymentsData.total}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button variant="outline" size="sm" className="h-8" disabled={paymentPage <= 1} onClick={() => setPaymentPage(1)}>First</Button>
                        <Button variant="outline" size="sm" className="h-8" disabled={paymentPage <= 1} onClick={() => setPaymentPage(paymentPage - 1)}>Prev</Button>
                        <span className="text-sm px-2">Page {paymentPage}</span>
                        <Button variant="outline" size="sm" className="h-8" disabled={paymentPage >= paymentTotalPages} onClick={() => setPaymentPage(paymentPage + 1)}>Next</Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Commissions Tab ─── */}
        <TabsContent value="commissions" className="space-y-4">
          {/* Filter */}
          <Card className="border-0 shadow-sm">
            <CardContent className="p-4">
              <Select value={commissionStatusFilter} onValueChange={(v) => { setCommissionStatusFilter(v); setCommissionPage(1) }}>
                <SelectTrigger className="h-9 w-full sm:w-[170px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Statuses</SelectItem>
                  <SelectItem value="Expected">Expected</SelectItem>
                  <SelectItem value="Partial">Partial</SelectItem>
                  <SelectItem value="Received">Received</SelectItem>
                  <SelectItem value="Cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Commissions Table */}
          <Card className="border-0 shadow-sm">
            <CardContent className="p-0">
              {commissionsLoading ? (
                <div className="p-6 space-y-4">
                  {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : !commissionsData?.data?.length ? (
                <div className="p-12 text-center">
                  <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-medium">No commissions found</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead>Student</TableHead>
                          <TableHead className="hidden md:table-cell">University</TableHead>
                          <TableHead className="hidden sm:table-cell">Type</TableHead>
                          <TableHead>Expected</TableHead>
                          <TableHead>Received</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="hidden lg:table-cell">Expected Date</TableHead>
                          <TableHead className="hidden lg:table-cell">Received Date</TableHead>
                          <TableHead className="w-[70px]">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {commissionsData.data.map((comm) => (
                          <TableRow key={comm.id} className={getCommissionAgeColor(comm.expectedDate)}>
                            <TableCell className="text-sm font-medium">
                              {comm.student ? `${comm.student.firstName} ${comm.student.lastName}` : '—'}
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-sm">
                              {comm.university?.name || '—'}
                            </TableCell>
                            <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                              <Badge variant="outline" className="text-xs">{comm.commissionType}</Badge>
                            </TableCell>
                            <TableCell className="text-sm font-semibold">{formatCurrency(comm.expectedAmount, comm.currency)}</TableCell>
                            <TableCell className="text-sm">{comm.receivedAmount > 0 ? formatCurrency(comm.receivedAmount, comm.currency) : '—'}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={`text-xs ${COMMISSION_STATUS_STYLE[comm.status] || ''}`}>
                                {comm.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{formatDate(comm.expectedDate)}</TableCell>
                            <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{formatDate(comm.receivedDate)}</TableCell>
                            <TableCell>
                              {(isAdmin || isSenior) && (
                                <Button variant="outline" size="sm" className="h-8" onClick={() => openCommissionUpdate(comm)}>
                                  Update
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  {commissionTotalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t">
                      <span className="text-sm text-muted-foreground">
                        {((commissionPage - 1) * 20) + 1}–{Math.min(commissionPage * 20, commissionsData.total)} of {commissionsData.total}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button variant="outline" size="sm" className="h-8" disabled={commissionPage <= 1} onClick={() => setCommissionPage(1)}>First</Button>
                        <Button variant="outline" size="sm" className="h-8" disabled={commissionPage <= 1} onClick={() => setCommissionPage(commissionPage - 1)}>Prev</Button>
                        <span className="text-sm px-2">Page {commissionPage}</span>
                        <Button variant="outline" size="sm" className="h-8" disabled={commissionPage >= commissionTotalPages} onClick={() => setCommissionPage(commissionPage + 1)}>Next</Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Revenue Chart Tab ─── */}
        <TabsContent value="revenue">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Monthly Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              {chartData.length > 0 ? (
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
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
                        formatter={(value: number) => [formatCurrency(value), 'Revenue']}
                      />
                      <Bar dataKey="revenue" fill="#059669" radius={[4, 4, 0, 0]} name="Revenue" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-muted-foreground">
                  <p>No revenue data available yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ─── Add Payment Dialog ─── */}
      <Dialog open={showAddPayment} onOpenChange={setShowAddPayment}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>Add a new payment record for a student</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label>Student *</Label>
              <Select value={payStudentId} onValueChange={setPayStudentId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a student..." />
                </SelectTrigger>
                <SelectContent>
                  {studentsData?.data?.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Payment Type</Label>
                <Select value={payType} onValueChange={setPayType}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Registration">Registration</SelectItem>
                    <SelectItem value="Service">Service Fee</SelectItem>
                    <SelectItem value="Tuition">Tuition</SelectItem>
                    <SelectItem value="Installment">Installment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Currency</Label>
                <Select value={payCurrency} onValueChange={setPayCurrency}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INR">INR</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                    <SelectItem value="AUD">AUD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Amount *</Label>
                <Input type="number" placeholder="0.00" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} min="0" step="0.01" />
              </div>
              <div className="space-y-2">
                <Label>Invoice #</Label>
                <Input placeholder="INV-001" value={payInvoiceNumber} onChange={(e) => setPayInvoiceNumber(e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Due Date</Label>
              <Input type="date" value={payDueDate} onChange={(e) => setPayDueDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea placeholder="Optional notes..." value={payNotes} onChange={(e) => setPayNotes(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddPayment(false)}>Cancel</Button>
            <Button onClick={handleCreatePayment} disabled={createPaymentMutation.isPending} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {createPaymentMutation.isPending ? 'Saving...' : 'Record Payment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Update Commission Dialog ─── */}
      <Dialog open={showCommissionDialog} onOpenChange={setShowCommissionDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Commission</DialogTitle>
            <DialogDescription>
              {selectedCommission?.student && `${selectedCommission.student.firstName} ${selectedCommission.student.lastName} — ${selectedCommission.university?.name}`}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={commStatus} onValueChange={setCommStatus}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Expected">Expected</SelectItem>
                  <SelectItem value="Partial">Partial</SelectItem>
                  <SelectItem value="Received">Received</SelectItem>
                  <SelectItem value="Cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Received Amount ({selectedCommission?.currency || 'USD'})</Label>
              <Input
                type="number"
                placeholder="0.00"
                value={commReceivedAmount}
                onChange={(e) => setCommReceivedAmount(e.target.value)}
                min="0"
                step="0.01"
              />
            </div>
            <div className="space-y-2">
              <Label>Received Date</Label>
              <Input type="date" value={commReceivedDate} onChange={(e) => setCommReceivedDate(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCommissionDialog(false)}>Cancel</Button>
            <Button onClick={handleUpdateCommission} disabled={updateCommissionMutation.isPending} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {updateCommissionMutation.isPending ? 'Saving...' : 'Update'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Delete Payment Dialog ─── */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Payment"
        description="Are you sure you want to delete this payment record? This action cannot be undone."
        confirmText="Delete"
        variant="destructive"
        onConfirm={() => selectedPayment && deletePaymentMutation.mutate(selectedPayment.id)}
      />
    </div>
  )
}

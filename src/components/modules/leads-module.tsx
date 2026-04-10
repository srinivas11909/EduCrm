'use client'

import { useState, useRef, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Users, Plus, Download, Upload, Search, ChevronLeft, ChevronRight,
  Phone, Mail, Calendar, Tag, FileText, X, UserCheck, MoreHorizontal,
  Trash2, Edit3, ExternalLink, AlertTriangle, Filter, UserPlus,
  Megaphone, Copy, Check, Globe, Link2,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'
import { StatusBadge } from '@/components/shared/status-badge'
import { TableSkeleton, CardSkeleton } from '@/components/shared/loading-skeleton'
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthStore } from '@/stores/auth-store'

// ─── Types ───────────────────────────────────────────────────────────

interface LeadCounselor {
  id: string
  name: string
  email: string
}

interface LeadBranch {
  id: string
  name: string
}

interface LeadCommunication {
  id: string
  type: string
  direction: string
  subject: string | null
  content: string
  createdAt: string
}

interface Lead {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  secondaryPhone: string | null
  source: string
  status: string
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  referralName: string | null
  counselorId: string | null
  branchId: string | null
  followUpDate: string | null
  notes: string | null
  tags: string | null
  isDuplicate: boolean
  convertedAt: string | null
  droppedReason: string | null
  createdAt: string
  updatedAt: string
  counselor: LeadCounselor | null
  branch: LeadBranch | null
  student: { id: string; firstName: string; lastName: string } | null
  _count: { communications: number }
  communications?: LeadCommunication[]
}

interface PipelineStatus {
  status: string
  count: number
}

interface Counselor {
  id: string
  name: string
  email: string
  role: string
}

const LEAD_STATUSES = ['New', 'Contacted', 'Follow-up', 'Interested', 'Not Interested', 'Converted', 'Dropped']
const LEAD_SOURCES = ['Website', 'Walk-in', 'Referral', 'Social Media', 'Event', 'Phone', 'Email Campaign', 'Partner', 'Advertisement', 'Other']

const STATUS_COLORS: Record<string, string> = {
  'New': 'bg-emerald-500',
  'Contacted': 'bg-sky-500',
  'Follow-up': 'bg-amber-500',
  'Interested': 'bg-violet-500',
  'Not Interested': 'bg-gray-400',
  'Converted': 'bg-emerald-500',
  'Dropped': 'bg-red-500',
}

const STATUS_STYLES: Record<string, string> = {
  'New': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Contacted': 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  'Follow-up': 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  'Interested': 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800',
  'Not Interested': 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700',
  'Converted': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Dropped': 'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
}

// ─── Empty form state ────────────────────────────────────────────────

interface LeadFormData {
  firstName: string
  lastName: string
  email: string
  phone: string
  secondaryPhone: string
  source: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
  referralName: string
  counselorId: string
  branchId: string
  followUpDate: string
  notes: string
  tags: string
}

const EMPTY_FORM: LeadFormData = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  secondaryPhone: '',
  source: 'Walk-in',
  utmSource: '',
  utmMedium: '',
  utmCampaign: '',
  referralName: '',
  counselorId: '',
  branchId: '',
  followUpDate: '',
  notes: '',
  tags: '',
}

// ─── LeadsModule Component ──────────────────────────────────────────

export function LeadsModule() {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Filter state
  const [statusFilter, setStatusFilter] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const limit = 10

  // Dialog state
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [showDetailSheet, setShowDetailSheet] = useState(false)
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null)
  const [formData, setFormData] = useState<LeadFormData>(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [isImporting, setIsImporting] = useState(false)
  const [importResult, setImportResult] = useState<{ total: number; success: number; failed: number; duplicates: number } | null>(null)
  const [showCampaignDialog, setShowCampaignDialog] = useState(false)
  const [copiedField, setCopiedField] = useState<string | null>(null)

  // ─── API Queries ─────────────────────────────────────────────────

  const { data: pipelineData, isLoading: pipelineLoading } = useQuery({
    queryKey: ['leads', 'pipeline'],
    queryFn: () => apiGet<{ data: { pipeline: PipelineStatus[]; totalLeads: number; counselorStats: unknown[] } }>('/api/leads/pipeline').then(r => r.data),
  })

  const { data: leadsResponse, isLoading: leadsLoading } = useQuery({
    queryKey: ['leads', statusFilter, searchQuery, page],
    queryFn: () => {
      const params: Record<string, string> = { page: String(page), limit: String(limit) }
      if (statusFilter !== 'All') params.status = statusFilter
      if (searchQuery) params.search = searchQuery
      return apiGet<{ data: Lead[]; total: number; page: number; limit: number }>('/api/leads', params)
    },
  })

  const { data: counselorsResponse } = useQuery({
    queryKey: ['counselors'],
    queryFn: () => apiGet<{ counselors: Counselor[] }>('/api/auth/counselors'),
  })

  const { data: selectedLead, isLoading: detailLoading } = useQuery({
    queryKey: ['lead', selectedLeadId],
    queryFn: () => apiGet<{ data: Lead }>(`/api/leads/${selectedLeadId}`).then(r => r.data),
    enabled: !!selectedLeadId,
  })

  // ─── Mutations ───────────────────────────────────────────────────

  const createLeadMutation = useMutation({
    mutationFn: (data: LeadFormData) => apiPost<{ data: Lead }>('/api/leads', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['leads', 'pipeline'] })
      setShowAddDialog(false)
      setFormData(EMPTY_FORM)
      setFormErrors({})
      toast.success('Lead created successfully!')
    },
    onError: (error: Error) => {
      const msg = error.message || 'Failed to create lead.'
      if (msg.includes('already exists') || msg.includes('409')) {
        setFormErrors({ email: 'A lead with this email and phone already exists.' })
        toast.error('Duplicate lead detected!', { description: 'A lead with this email and phone already exists.' })
      } else {
        toast.error('Failed to create lead', { description: msg })
      }
    },
  })

  const updateLeadStatusMutation = useMutation({
    mutationFn: ({ id, status, droppedReason }: { id: string; status: string; droppedReason?: string }) =>
      apiPut(`/api/leads/${id}`, { status, droppedReason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['leads', 'pipeline'] })
      queryClient.invalidateQueries({ queryKey: ['lead', selectedLeadId] })
      toast.success('Lead status updated!')
    },
    onError: (error: Error) => {
      toast.error('Failed to update lead', { description: error.message })
    },
  })

  const convertToStudentMutation = useMutation({
    mutationFn: (lead: Lead) =>
      apiPost('/api/students', {
        leadId: lead.id,
        firstName: lead.firstName,
        lastName: lead.lastName,
        email: lead.email,
        phone: lead.phone,
        secondaryPhone: lead.secondaryPhone,
        source: lead.source,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['leads', 'pipeline'] })
      queryClient.invalidateQueries({ queryKey: ['students'] })
      setShowDetailSheet(false)
      toast.success('Lead converted to student!')
    },
    onError: (error: Error) => {
      toast.error('Conversion failed', { description: error.message })
    },
  })

  const deleteLeadMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/leads/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['leads', 'pipeline'] })
      setShowDetailSheet(false)
      setSelectedLeadId(null)
      toast.success('Lead deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error('Failed to delete lead', { description: error.message })
    },
  })

  const importLeadsMutation = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      const token = useAuthStore.getState().token
      return fetch('/api/leads/bulk-import', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      }).then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Import failed')
        return data.data as { total: number; success: number; failed: number; duplicates: number; errors: unknown[] }
      })
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['leads', 'pipeline'] })
      setImportResult(result)
      toast.success(`Import completed: ${result.success} imported, ${result.failed} failed`)
      setIsImporting(false)
    },
    onError: (error: Error) => {
      toast.error('Import failed', { description: error.message })
      setIsImporting(false)
    },
  })

  // ─── Handlers ────────────────────────────────────────────────────

  const handleFormChange = useCallback((field: keyof LeadFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (formErrors[field]) {
      setFormErrors(prev => { const n = { ...prev }; delete n[field]; return n })
    }
  }, [formErrors])

  const handleSubmitAdd = useCallback(() => {
    const errors: Record<string, string> = {}
    if (!formData.firstName.trim()) errors.firstName = 'First name is required'
    if (!formData.lastName.trim()) errors.lastName = 'Last name is required'
    if (!formData.email.trim()) errors.email = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(formData.email)) errors.email = 'Invalid email format'
    if (!formData.phone.trim()) errors.phone = 'Phone is required'
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors)
      return
    }
    createLeadMutation.mutate(formData)
  }, [formData, createLeadMutation])

  const handleExportCSV = useCallback(() => {
    const leads = leadsResponse?.data || []
    if (leads.length === 0) {
      toast.info('No leads to export')
      return
    }
    const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Source', 'Status', 'Counselor', 'Follow-up Date', 'Created At', 'Notes']
    const rows = leads.map(l => [
      l.firstName, l.lastName, l.email, l.phone, l.source, l.status,
      l.counselor?.name || '', l.followUpDate ? new Date(l.followUpDate).toLocaleDateString() : '',
      new Date(l.createdAt).toLocaleDateString(), l.notes || '',
    ])
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `leads_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('CSV exported successfully!')
  }, [leadsResponse])

  const handleImportFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsImporting(true)
    setImportResult(null)
    importLeadsMutation.mutate(file)
    e.target.value = ''
  }, [importLeadsMutation])

  const openLeadDetail = useCallback((id: string) => {
    setSelectedLeadId(id)
    setShowDetailSheet(true)
  }, [])

  const leads = leadsResponse?.data || []
  const totalLeads = leadsResponse?.total || 0
  const totalPages = Math.ceil(totalLeads / limit)
  const pipeline = pipelineData?.pipeline || []
  const counselors = counselorsResponse?.counselors || []

  // ─── Render ──────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leads"
        description="Manage and track prospective students"
        icon={Users}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Leads' }]}
        actions={
          <div className="flex gap-2">
            <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleImportFile} />
            <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isImporting}>
              <Upload className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">{isImporting ? 'Importing...' : 'Import'}</span>
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">Export</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowCampaignDialog(true)} className="border-violet-200 text-violet-700 hover:bg-violet-50 dark:border-violet-800 dark:text-violet-300">
              <Megaphone className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">Campaign</span>
            </Button>
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => { setFormData(EMPTY_FORM); setFormErrors({}); setShowAddDialog(true) }}>
              <Plus className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">Add Lead</span>
            </Button>
          </div>
        }
      />

      {/* Import result toast-like banner */}
      {importResult && (
        <Card className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30">
          <CardContent className="p-3 flex items-center justify-between">
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Import complete: <strong>{importResult.success}</strong> imported, <strong>{importResult.duplicates}</strong> duplicates, <strong>{importResult.failed}</strong> failed out of {importResult.total} total.
            </p>
            <Button variant="ghost" size="sm" onClick={() => setImportResult(null)}><X className="h-4 w-4" /></Button>
          </CardContent>
        </Card>
      )}

      {/* Pipeline summary cards */}
      {pipelineLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {Array.from({ length: 7 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {pipeline.map((item) => (
            <Card
              key={item.status}
              className="border-0 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => { setStatusFilter(item.status); setPage(1) }}
            >
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`h-2.5 w-2.5 rounded-full ${STATUS_COLORS[item.status] || 'bg-gray-400'}`} />
                <div>
                  <p className="text-2xl font-bold">{item.count}</p>
                  <p className="text-xs text-muted-foreground">{item.status}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Search + Status filter tabs */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, email or phone..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1) }}
          />
        </div>
      </div>

      <Tabs value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="All">All</TabsTrigger>
          {LEAD_STATUSES.map(s => (
            <TabsTrigger key={s} value={s} className="text-xs">{s}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Leads table */}
      <Card>
        <CardContent className="p-0">
          {leadsLoading ? (
            <div className="p-6">
              <TableSkeleton rows={5} cols={6} />
            </div>
          ) : leads.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No leads found"
              description={searchQuery ? 'Try a different search term' : 'Start by adding your first lead'}
              actionLabel={!searchQuery ? 'Add Lead' : undefined}
              onAction={!searchQuery ? () => setShowAddDialog(true) : undefined}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[250px]">Name</TableHead>
                    <TableHead className="hidden md:table-cell">Phone</TableHead>
                    <TableHead className="hidden sm:table-cell">Source</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden lg:table-cell">Counselor</TableHead>
                    <TableHead className="hidden xl:table-cell">Follow-up</TableHead>
                    <TableHead className="w-[50px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leads.map((lead) => (
                    <TableRow
                      key={lead.id}
                      className="cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => openLeadDetail(lead.id)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center flex-shrink-0">
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                              {lead.firstName[0]}{lead.lastName[0]}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{lead.firstName} {lead.lastName}</p>
                            <p className="text-xs text-muted-foreground truncate">{lead.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <span className="text-sm">{lead.phone}</span>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge variant="outline" className="font-normal text-xs">{lead.source}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs ${STATUS_STYLES[lead.status] || ''}`}>
                          {lead.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span className="text-sm text-muted-foreground">
                          {lead.counselor?.name || <span className="text-muted-foreground/50">Unassigned</span>}
                        </span>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        {lead.followUpDate ? (
                          <span className="text-sm text-muted-foreground">
                            {new Date(lead.followUpDate).toLocaleDateString()}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground/50">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openLeadDetail(lead.id) }}>
                              <ExternalLink className="h-4 w-4 mr-2" /> View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); convertToStudentMutation.mutate(lead) }}>
                              <UserPlus className="h-4 w-4 mr-2" /> Convert to Student
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-red-600"
                              onClick={(e) => { e.stopPropagation(); deleteLeadMutation.mutate(lead.id) }}
                            >
                              <Trash2 className="h-4 w-4 mr-2" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t">
              <p className="text-sm text-muted-foreground">
                Showing {((page - 1) * limit) + 1}–{Math.min(page * limit, totalLeads)} of {totalLeads}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="flex gap-1">
                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                    const p = page <= 3 ? i + 1 : page + i - 2
                    if (p < 1 || p > totalPages) return null
                    return (
                      <Button
                        key={p}
                        variant={p === page ? 'default' : 'outline'}
                        size="sm"
                        className="w-8 h-8 p-0"
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </Button>
                    )
                  })}
                </div>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ─── Add Lead Dialog ────────────────────────────────────── */}
      <Dialog open={showAddDialog} onOpenChange={(open) => { if (!open) { setShowAddDialog(false); setFormErrors({}) } }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Lead</DialogTitle>
            <DialogDescription>Enter the lead information below. Fields marked * are required.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>First Name *</Label>
                <Input
                  placeholder="John"
                  value={formData.firstName}
                  onChange={(e) => handleFormChange('firstName', e.target.value)}
                />
                {formErrors.firstName && <p className="text-xs text-red-500">{formErrors.firstName}</p>}
              </div>
              <div className="space-y-2">
                <Label>Last Name *</Label>
                <Input
                  placeholder="Doe"
                  value={formData.lastName}
                  onChange={(e) => handleFormChange('lastName', e.target.value)}
                />
                {formErrors.lastName && <p className="text-xs text-red-500">{formErrors.lastName}</p>}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input
                type="email"
                placeholder="john@example.com"
                value={formData.email}
                onChange={(e) => handleFormChange('email', e.target.value)}
              />
              {formErrors.email && <p className="text-xs text-red-500">{formErrors.email}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Phone *</Label>
                <Input
                  placeholder="+1 234 567 8900"
                  value={formData.phone}
                  onChange={(e) => handleFormChange('phone', e.target.value)}
                />
                {formErrors.phone && <p className="text-xs text-red-500">{formErrors.phone}</p>}
              </div>
              <div className="space-y-2">
                <Label>Secondary Phone</Label>
                <Input
                  placeholder="+1 234 567 8901"
                  value={formData.secondaryPhone}
                  onChange={(e) => handleFormChange('secondaryPhone', e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Source</Label>
                <Select value={formData.source} onValueChange={(v) => handleFormChange('source', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LEAD_SOURCES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Assign Counselor</Label>
                <Select value={formData.counselorId} onValueChange={(v) => handleFormChange('counselorId', v)}>
                  <SelectTrigger><SelectValue placeholder="Auto-assign" /></SelectTrigger>
                  <SelectContent>
                    {counselors.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Follow-up Date</Label>
              <Input
                type="date"
                value={formData.followUpDate}
                onChange={(e) => handleFormChange('followUpDate', e.target.value)}
              />
            </div>
            <Separator />
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">UTM / Marketing</p>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label className="text-xs">UTM Source</Label>
                <Input placeholder="google" value={formData.utmSource} onChange={(e) => handleFormChange('utmSource', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">UTM Medium</Label>
                <Input placeholder="cpc" value={formData.utmMedium} onChange={(e) => handleFormChange('utmMedium', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">UTM Campaign</Label>
                <Input placeholder="spring2025" value={formData.utmCampaign} onChange={(e) => handleFormChange('utmCampaign', e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Referral Name</Label>
              <Input placeholder="Who referred them?" value={formData.referralName} onChange={(e) => handleFormChange('referralName', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Tags</Label>
              <Input placeholder="comma, separated, tags" value={formData.tags} onChange={(e) => handleFormChange('tags', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea placeholder="Additional notes about this lead..." value={formData.notes} onChange={(e) => handleFormChange('notes', e.target.value)} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleSubmitAdd}
              disabled={createLeadMutation.isPending}
            >
              {createLeadMutation.isPending ? 'Creating...' : 'Create Lead'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Lead Detail Sheet ──────────────────────────────────── */}
      <Sheet open={showDetailSheet} onOpenChange={(open) => { if (!open) { setShowDetailSheet(false); setSelectedLeadId(null) } }}>
        <SheetContent side="right" className="sm:max-w-lg w-full overflow-y-auto p-0">
          {detailLoading || !selectedLead ? (
            <div className="p-6 space-y-4">
              <CardSkeleton />
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : (
            <>
              <SheetHeader className="p-6 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                    <span className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">
                      {selectedLead.firstName[0]}{selectedLead.lastName[0]}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <SheetTitle className="text-lg">{selectedLead.firstName} {selectedLead.lastName}</SheetTitle>
                    <SheetDescription>{selectedLead.email}</SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <div className="px-6 space-y-6 pb-6">
                {/* Status change */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</Label>
                  <Select
                    value={selectedLead.status}
                    onValueChange={(v) => updateLeadStatusMutation.mutate({ id: selectedLead.id, status: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LEAD_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                {/* Contact info */}
                <div className="grid grid-cols-1 gap-3">
                  <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Contact Information</h4>
                  <div className="flex items-center gap-3 text-sm">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span>{selectedLead.phone}</span>
                  </div>
                  {selectedLead.secondaryPhone && (
                    <div className="flex items-center gap-3 text-sm">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">{selectedLead.secondaryPhone}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-3 text-sm">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span>{selectedLead.email}</span>
                  </div>
                </div>

                <Separator />

                {/* Lead details */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Source</p>
                    <p className="text-sm font-medium">{selectedLead.source}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Counselor</p>
                    <p className="text-sm font-medium">{selectedLead.counselor?.name || 'Unassigned'}</p>
                  </div>
                  {selectedLead.branch && (
                    <div>
                      <p className="text-xs text-muted-foreground">Branch</p>
                      <p className="text-sm font-medium">{selectedLead.branch.name}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-muted-foreground">Created</p>
                    <p className="text-sm font-medium">{new Date(selectedLead.createdAt).toLocaleDateString()}</p>
                  </div>
                  {selectedLead.followUpDate && (
                    <div>
                      <p className="text-xs text-muted-foreground">Follow-up Date</p>
                      <p className="text-sm font-medium">{new Date(selectedLead.followUpDate).toLocaleDateString()}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-muted-foreground">Communications</p>
                    <p className="text-sm font-medium">{selectedLead._count?.communications || 0}</p>
                  </div>
                </div>

                {selectedLead.tags && (
                  <>
                    <Separator />
                    <div className="flex items-center gap-2 flex-wrap">
                      <Tag className="h-4 w-4 text-muted-foreground" />
                      {selectedLead.tags.split(',').map((t, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">{t.trim()}</Badge>
                      ))}
                    </div>
                  </>
                )}

                {/* UTM info */}
                {(selectedLead.utmSource || selectedLead.utmMedium || selectedLead.utmCampaign || selectedLead.referralName) && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Marketing / UTM</h4>
                      <div className="grid grid-cols-2 gap-3">
                        {selectedLead.utmSource && (
                          <div>
                            <p className="text-xs text-muted-foreground">UTM Source</p>
                            <p className="text-sm font-medium">{selectedLead.utmSource}</p>
                          </div>
                        )}
                        {selectedLead.utmMedium && (
                          <div>
                            <p className="text-xs text-muted-foreground">UTM Medium</p>
                            <p className="text-sm font-medium">{selectedLead.utmMedium}</p>
                          </div>
                        )}
                        {selectedLead.utmCampaign && (
                          <div>
                            <p className="text-xs text-muted-foreground">UTM Campaign</p>
                            <p className="text-sm font-medium">{selectedLead.utmCampaign}</p>
                          </div>
                        )}
                        {selectedLead.referralName && (
                          <div>
                            <p className="text-xs text-muted-foreground">Referral</p>
                            <p className="text-sm font-medium">{selectedLead.referralName}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {/* Notes */}
                {selectedLead.notes && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Notes</h4>
                      <p className="text-sm whitespace-pre-wrap bg-muted/50 rounded-lg p-3">{selectedLead.notes}</p>
                    </div>
                  </>
                )}

                {/* Communication log */}
                {selectedLead.communications && selectedLead.communications.length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Recent Communications</h4>
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {selectedLead.communications.map((comm) => (
                          <div key={comm.id} className="bg-muted/50 rounded-lg p-3">
                            <div className="flex items-center justify-between">
                              <p className="text-sm font-medium">{comm.type} — {comm.direction}</p>
                              <span className="text-xs text-muted-foreground">
                                {new Date(comm.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            {comm.subject && <p className="text-xs text-muted-foreground mt-1">{comm.subject}</p>}
                            <p className="text-xs mt-1 line-clamp-2">{comm.content}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Actions */}
                <Separator />
                <div className="flex gap-2">
                  {!selectedLead.student && selectedLead.status !== 'Converted' && selectedLead.status !== 'Dropped' && (
                    <Button
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                      onClick={() => convertToStudentMutation.mutate(selectedLead)}
                      disabled={convertToStudentMutation.isPending}
                    >
                      <UserPlus className="h-4 w-4 mr-2" />
                      {convertToStudentMutation.isPending ? 'Converting...' : 'Convert to Student'}
                    </Button>
                  )}
                  {selectedLead.student && (
                    <div className="flex-1 flex items-center gap-2 text-sm text-emerald-600">
                      <UserCheck className="h-4 w-4" />
                      Already converted to student
                    </div>
                  )}
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => deleteLeadMutation.mutate(selectedLead.id)}
                    disabled={deleteLeadMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 mr-1.5" />
                    Delete
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* ─── Campaign Integration Dialog ──────────────────────── */}
      <Dialog open={showCampaignDialog} onOpenChange={setShowCampaignDialog}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Megaphone className="h-5 w-5 text-violet-600" /> Campaign Lead Capture</DialogTitle>
            <DialogDescription>Connect your Instagram, Facebook, Google Ads, and other campaigns to automatically capture leads into your CRM.</DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-2">

            {/* How it works */}
            <Card className="bg-violet-50 border-violet-200 dark:bg-violet-950/30 dark:border-violet-800">
              <CardContent className="p-4">
                <h4 className="text-sm font-semibold text-violet-800 dark:text-violet-200 mb-2">How It Works</h4>
                <p className="text-sm text-violet-700 dark:text-violet-300">When a prospect fills a form on your Instagram ad, Facebook Lead Ad, Google Ads landing page, or any external campaign, the data is automatically sent to your CRM as a new lead. Leads are auto-assigned to counselors based on workload, and UTM tracking tags show exactly which campaign generated each lead.</p>
              </CardContent>
            </Card>

            {/* 1. Webhook URL */}
            <div className="space-y-2">
              <Label className="text-sm font-semibold flex items-center gap-2"><Link2 className="h-4 w-4" /> Your Webhook URL (API Endpoint)</Label>
              <p className="text-xs text-muted-foreground">Use this URL in Meta Business Suite, Google Ads webhook, Zapier, Make, or any platform that supports webhooks.</p>
              <div className="flex items-center gap-2">
                <Input readOnly value={`${typeof window !== 'undefined' ? window.location.origin : ''}/api/leads/capture`} className="font-mono text-xs bg-muted" />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/api/leads/capture`)
                    setCopiedField('webhook')
                    setTimeout(() => setCopiedField(null), 2000)
                  }}
                >
                  {copiedField === 'webhook' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <Separator />

            {/* 2. Embeddable Form URL */}
            <div className="space-y-2">
              <Label className="text-sm font-semibold flex items-center gap-2"><Globe className="h-4 w-4" /> Embeddable Lead Form URL</Label>
              <p className="text-xs text-muted-foreground">Share this link in your Instagram bio, WhatsApp, email campaigns, or embed it via iframe on your website. UTM parameters are auto-captured from the URL.</p>
              <div className="flex items-center gap-2">
                <Input readOnly value={`${typeof window !== 'undefined' ? window.location.origin : ''}/api/capture-page?source=Social+Media`} className="font-mono text-xs bg-muted" />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/api/capture-page?source=Social+Media&utm_source=instagram`)
                    setCopiedField('formUrl')
                    setTimeout(() => setCopiedField(null), 2000)
                  }}
                >
                  {copiedField === 'formUrl' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <Separator />

            {/* 3. Iframe Embed Code */}
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Embed on Your Website (iframe)</Label>
              <p className="text-xs text-muted-foreground">Copy this HTML snippet and paste it into any web page to show the lead capture form directly on your site.</p>
              <div className="relative">
                <pre className="bg-slate-950 text-slate-200 rounded-lg p-3 text-xs overflow-x-auto whitespace-pre-wrap">
{`<iframe
  src="${typeof window !== 'undefined' ? window.location.origin : ''}/api/capture-page?brand=YourBrand&source=Website"
  width="480"
  height="620"
  frameborder="0"
  style="border:none; border-radius:12px; box-shadow:0 4px 24px rgba(0,0,0,0.1);"
></iframe>`}
                </pre>
                <Button
                  size="icon"
                  variant="ghost"
                  className="absolute top-2 right-2 h-7 w-7 bg-slate-800 hover:bg-slate-700 text-slate-300"
                  onClick={() => {
                    navigator.clipboard.writeText(`<iframe\n  src="${window.location.origin}/api/capture-page?brand=YourBrand&source=Website"\n  width="480"\n  height="620"\n  frameborder="0"\n  style="border:none; border-radius:12px; box-shadow:0 4px 24px rgba(0,0,0,0.1);"\n></iframe>`)
                    setCopiedField('iframe')
                    setTimeout(() => setCopiedField(null), 2000)
                  }}
                >
                  {copiedField === 'iframe' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>

            <Separator />

            {/* 4. cURL test command */}
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Test the Webhook (cURL)</Label>
              <p className="text-xs text-muted-foreground">Run this command in your terminal to test that the webhook is working.</p>
              <div className="relative">
                <pre className="bg-slate-950 text-slate-200 rounded-lg p-3 text-xs overflow-x-auto whitespace-pre-wrap">
{`curl -X POST ${typeof window !== 'undefined' ? window.location.origin : ''}/api/leads/capture \\
  -H "Content-Type: application/json" \\
  -d '{
    "firstName": "Test",
    "lastName": "User",
    "email": "test@example.com",
    "phone": "+919876543210",
    "source": "Social Media",
    "utm_source": "instagram",
    "utm_campaign": "spring_2025"
  }'`}
                </pre>
                <Button
                  size="icon"
                  variant="ghost"
                  className="absolute top-2 right-2 h-7 w-7 bg-slate-800 hover:bg-slate-700 text-slate-300"
                  onClick={() => {
                    navigator.clipboard.writeText(`curl -X POST ${window.location.origin}/api/leads/capture \\\n  -H "Content-Type: application/json" \\\n  -d '{"firstName":"Test","lastName":"User","email":"test@example.com","phone":"+919876543210","source":"Social Media","utm_source":"instagram","utm_campaign":"spring_2025"}'`)
                    setCopiedField('curl')
                    setTimeout(() => setCopiedField(null), 2000)
                  }}
                >
                  {copiedField === 'curl' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>

            <Separator />

            {/* 5. Platform-specific setup guides */}
            <div className="space-y-3">
              <Label className="text-sm font-semibold">Platform Setup Guides</Label>

              <Card className="border">
                <CardContent className="p-3 space-y-1.5">
                  <h5 className="text-sm font-medium flex items-center gap-2">
                    <span className="text-base">📸</span> Instagram / Facebook Lead Ads
                  </h5>
                  <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
                    <li>Go to Meta Business Suite &gt; Ad Manager &gt; Lead Form</li>
                    <li>After creating the form, go to CRM Integrations</li>
                    <li>Select "Webhook" as the integration type</li>
                    <li>Paste the Webhook URL above</li>
                    <li>Leads will auto-sync to your CRM with UTM tags</li>
                  </ol>
                </CardContent>
              </Card>

              <Card className="border">
                <CardContent className="p-3 space-y-1.5">
                  <h5 className="text-sm font-medium flex items-center gap-2">
                    <span className="text-base">🔍</span> Google Ads
                  </h5>
                  <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
                    <li>Create a landing page with the embeddable form (iframe above)</li>
                    <li>Or use Google Ads webhook extension / Zapier integration</li>
                    <li>Add UTM params to your ad URLs: <code className="bg-muted px-1 rounded">?utm_source=google&utm_medium=cpc&utm_campaign=your_campaign</code></li>
                    <li>Leads will be tagged with Google Ads campaign data</li>
                  </ol>
                </CardContent>
              </Card>

              <Card className="border">
                <CardContent className="p-3 space-y-1.5">
                  <h5 className="text-sm font-medium flex items-center gap-2">
                    <span className="text-base">⚡</span> Zapier / Make / n8n
                  </h5>
                  <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
                    <li>Create a new automation with the trigger of your choice</li>
                    <li>Add a "Webhook" or "HTTP" action step</li>
                    <li>Set Method to POST and URL to the Webhook URL above</li>
                    <li>Map fields: firstName, lastName, email, phone, source, utm_source, utm_campaign</li>
                    <li>Test and activate the workflow</li>
                  </ol>
                </CardContent>
              </Card>

              <Card className="border">
                <CardContent className="p-3 space-y-1.5">
                  <h5 className="text-sm font-medium flex items-center gap-2">
                    <span className="text-base">📱</span> WhatsApp / Instagram Bio / QR Code
                  </h5>
                  <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
                    <li>Use the Embeddable Form URL with UTM params appended</li>
                    <li>Example: <code className="bg-muted px-1 rounded break-all text-[10px]">{typeof window !== 'undefined' ? window.location.origin : ''}/api/capture-page?utm_source=instagram&utm_medium=bio</code></li>
                    <li>Generate a QR code from this URL and print on flyers/banners</li>
                    <li>Share the link in WhatsApp broadcasts, Instagram bio, or email signatures</li>
                  </ol>
                </CardContent>
              </Card>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  )
}

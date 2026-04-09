'use client'

import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  MessageSquare, Plus, Phone, Mail, MessageCircle, User, Search,
  Filter, CalendarDays, Eye, Trash2, ArrowDown, ArrowUp, X, Clock,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { apiGet, apiPost, apiDelete } from '@/lib/api'

// ─── Types ───────────────────────────────────────────────────────────
interface Communication {
  id: string
  type: string
  direction: string
  subject: string | null
  content: string
  duration: number | null
  scheduledAt: string | null
  status: string
  createdAt: string
  updatedAt: string
  studentId: string | null
  leadId: string | null
  counselorId: string
  counselor: { id: string; name: string }
  student: { id: string; firstName: string; lastName: string } | null
  lead: { id: string; firstName: string; lastName: string } | null
}

interface StudentOption {
  id: string
  firstName: string
  lastName: string
  email: string
}

interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
}

// ─── Helpers ─────────────────────────────────────────────────────────
const TYPE_CONFIG: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  Call: { icon: Phone, color: 'text-emerald-600', bg: 'bg-emerald-100 dark:bg-emerald-950/50' },
  Email: { icon: Mail, color: 'text-sky-600', bg: 'bg-sky-100 dark:bg-sky-950/50' },
  WhatsApp: { icon: MessageCircle, color: 'text-green-600', bg: 'bg-green-100 dark:bg-green-950/50' },
  'In-Person': { icon: User, color: 'text-amber-600', bg: 'bg-amber-100 dark:bg-amber-950/50' },
  Note: { icon: MessageSquare, color: 'text-purple-600', bg: 'bg-purple-100 dark:bg-purple-950/50' },
}

const DIRECTION_STYLE: Record<string, string> = {
  Inbound: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  Outbound: 'bg-sky-100 text-sky-700 border-sky-200',
}

const STATUS_STYLE: Record<string, string> = {
  Completed: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  Scheduled: 'bg-amber-100 text-amber-700 border-amber-200',
  Missed: 'bg-red-100 text-red-700 border-red-200',
  Pending: 'bg-gray-100 text-gray-600 border-gray-200',
}

function formatName(s: { firstName: string; lastName: string } | null) {
  return s ? `${s.firstName} ${s.lastName}` : '—'
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// ─── Component ───────────────────────────────────────────────────────
export function CommunicationsModule() {
  const queryClient = useQueryClient()

  // Filters
  const [page, setPage] = useState(1)
  const [typeFilter, setTypeFilter] = useState<string>('__all__')
  const [directionFilter, setDirectionFilter] = useState<string>('__all__')
  const [searchQuery, setSearchQuery] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // Dialogs
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [showDetailDialog, setShowDetailDialog] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [selectedComm, setSelectedComm] = useState<Communication | null>(null)

  // Add form
  const [formType, setFormType] = useState('Call')
  const [formDirection, setFormDirection] = useState('Outbound')
  const [formStudentId, setFormStudentId] = useState('')
  const [formSubject, setFormSubject] = useState('')
  const [formContent, setFormContent] = useState('')
  const [formDuration, setFormDuration] = useState('')
  const [formScheduledAt, setFormScheduledAt] = useState('')

  // Fetch students for dropdown
  const { data: studentsData } = useQuery<PaginatedResponse<StudentOption>>({
    queryKey: ['students-dropdown'],
    queryFn: () => apiGet('/api/students?limit=100'),
  })

  // Fetch communications
  const { data, isLoading } = useQuery<PaginatedResponse<Communication>>({
    queryKey: ['communications', page, typeFilter, directionFilter, searchQuery, startDate, endDate],
    queryFn: () => {
      const params: Record<string, string> = { page: String(page), limit: '20' }
      if (typeFilter !== '__all__') params.type = typeFilter
      if (directionFilter !== '__all__') params.direction = directionFilter
      if (searchQuery) params.studentId = searchQuery
      if (startDate) params.startDate = startDate
      if (endDate) params.endDate = endDate
      return apiGet('/api/communications?' + new URLSearchParams(params).toString())
    },
  })

  // Stats query
  const { data: allComms } = useQuery<PaginatedResponse<Communication>>({
    queryKey: ['communications-all-stats'],
    queryFn: () => apiGet('/api/communications?limit=1000'),
  })

  const stats = allComms?.data
    ? {
        total: allComms.total,
        calls: allComms.data.filter((c) => c.type === 'Call').length,
        emails: allComms.data.filter((c) => c.type === 'Email').length,
        whatsapp: allComms.data.filter((c) => c.type === 'WhatsApp').length,
        inPerson: allComms.data.filter((c) => c.type === 'In-Person').length,
      }
    : { total: 0, calls: 0, emails: 0, whatsapp: 0, inPerson: 0 }

  // Create communication mutation
  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost('/api/communications', body),
    onSuccess: () => {
      toast.success('Communication logged successfully')
      queryClient.invalidateQueries({ queryKey: ['communications'] })
      setShowAddDialog(false)
      resetForm()
    },
    onError: () => toast.error('Failed to log communication'),
  })

  // Delete communication mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/communications/${id}`),
    onSuccess: () => {
      toast.success('Communication deleted')
      queryClient.invalidateQueries({ queryKey: ['communications'] })
      setShowDeleteDialog(false)
      setSelectedComm(null)
    },
    onError: () => toast.error('Failed to delete communication'),
  })

  const resetForm = () => {
    setFormType('Call')
    setFormDirection('Outbound')
    setFormStudentId('')
    setFormSubject('')
    setFormContent('')
    setFormDuration('')
    setFormScheduledAt('')
  }

  const handleCreate = useCallback(() => {
    if (!formContent.trim()) {
      toast.error('Content is required')
      return
    }
    createMutation.mutate({
      type: formType,
      direction: formDirection,
      studentId: formStudentId || undefined,
      subject: formSubject || undefined,
      content: formContent,
      duration: formDuration ? parseInt(formDuration) : undefined,
      scheduledAt: formScheduledAt || undefined,
      status: formScheduledAt ? 'Scheduled' : 'Completed',
    })
  }, [formType, formDirection, formStudentId, formSubject, formContent, formDuration, formScheduledAt, createMutation])

  const openDetail = (comm: Communication) => {
    setSelectedComm(comm)
    setShowDetailDialog(true)
  }

  const openDelete = (comm: Communication) => {
    setSelectedComm(comm)
    setShowDeleteDialog(true)
  }

  const totalPages = data ? Math.ceil(data.total / 20) : 1

  return (
    <div className="space-y-6">
      <PageHeader
        title="Communications"
        description="Track all interactions with students and leads"
        icon={MessageSquare}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Communications' }]}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => { resetForm(); setShowAddDialog(true) }} className="bg-emerald-600 hover:bg-emerald-700 text-white border-0">
              <Plus className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">Log Communication</span>
            </Button>
          </div>
        }
      />

      {/* Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total Logs', count: stats.total, icon: MessageSquare, color: 'text-emerald-600', bg: 'bg-emerald-100 dark:bg-emerald-950/50' },
          { label: 'Calls', count: stats.calls, icon: Phone, color: 'text-emerald-600', bg: 'bg-emerald-100 dark:bg-emerald-950/50' },
          { label: 'Emails', count: stats.emails, icon: Mail, color: 'text-sky-600', bg: 'bg-sky-100 dark:bg-sky-950/50' },
          { label: 'WhatsApp', count: stats.whatsapp, icon: MessageCircle, color: 'text-green-600', bg: 'bg-green-100 dark:bg-green-950/50' },
          { label: 'In-Person', count: stats.inPerson, icon: User, color: 'text-amber-600', bg: 'bg-amber-100 dark:bg-amber-950/50' },
        ].map((item) => {
          const Icon = item.icon
          return (
            <Card key={item.label} className="border-0 shadow-sm">
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`h-9 w-9 rounded-lg ${item.bg} flex items-center justify-center shrink-0`}>
                  <Icon className={`h-4 w-4 ${item.color}`} />
                </div>
                <div>
                  <p className={`text-xl font-bold ${item.color}`}>{item.count}</p>
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Filters */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by student name..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setPage(1) }}
                className="pl-9 h-9"
              />
            </div>
            <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setPage(1) }}>
              <SelectTrigger className="h-9 w-full lg:w-[150px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Types</SelectItem>
                <SelectItem value="Call">Call</SelectItem>
                <SelectItem value="Email">Email</SelectItem>
                <SelectItem value="WhatsApp">WhatsApp</SelectItem>
                <SelectItem value="In-Person">In-Person</SelectItem>
                <SelectItem value="Note">Note</SelectItem>
              </SelectContent>
            </Select>
            <Select value={directionFilter} onValueChange={(v) => { setDirectionFilter(v); setPage(1) }}>
              <SelectTrigger className="h-9 w-full lg:w-[150px]">
                <SelectValue placeholder="Direction" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Directions</SelectItem>
                <SelectItem value="Inbound">Inbound</SelectItem>
                <SelectItem value="Outbound">Outbound</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1) }} className="h-9 w-full lg:w-auto" />
              <span className="text-muted-foreground text-sm">to</span>
              <Input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1) }} className="h-9 w-full lg:w-auto" />
              {(startDate || endDate) && (
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => { setStartDate(''); setEndDate('') }}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Communications Table */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !data?.data?.length ? (
            <div className="p-12 text-center">
              <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground font-medium">No communications found</p>
              <p className="text-sm text-muted-foreground mt-1">Log your first communication to get started</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="w-[140px]">Date</TableHead>
                      <TableHead className="w-[120px]">Type</TableHead>
                      <TableHead className="w-[110px]">Direction</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead className="hidden md:table-cell">Counselor</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead className="hidden lg:table-cell w-[80px]">Duration</TableHead>
                      <TableHead className="w-[100px]">Status</TableHead>
                      <TableHead className="w-[80px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.data.map((comm) => {
                      const typeConf = TYPE_CONFIG[comm.type] || TYPE_CONFIG.Note
                      const TypeIcon = typeConf.icon
                      return (
                        <TableRow key={comm.id} className="cursor-pointer hover:bg-muted/30" onClick={() => openDetail(comm)}>
                          <TableCell className="text-sm text-muted-foreground">
                            {new Date(comm.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className={`h-7 w-7 rounded-lg ${typeConf.bg} flex items-center justify-center`}>
                                <TypeIcon className={`h-3.5 w-3.5 ${typeConf.color}`} />
                              </div>
                              <span className="text-sm">{comm.type}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={`text-xs ${DIRECTION_STYLE[comm.direction] || ''}`}>
                              {comm.direction === 'Inbound' ? <ArrowDown className="h-3 w-3 mr-0.5" /> : <ArrowUp className="h-3 w-3 mr-0.5" />}
                              {comm.direction}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm font-medium">
                            {comm.student ? formatName(comm.student) : comm.lead ? formatName(comm.lead) : '—'}
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                            {comm.counselor.name}
                          </TableCell>
                          <TableCell className="text-sm max-w-[200px] truncate">
                            {comm.subject || comm.content.substring(0, 50) + (comm.content.length > 50 ? '...' : '')}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                            {comm.duration ? `${comm.duration} min` : '—'}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={`text-xs ${STATUS_STYLE[comm.status] || ''}`}>
                              {comm.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openDetail(comm)}>
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => openDelete(comm)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t">
                  <span className="text-sm text-muted-foreground">
                    Showing {((page - 1) * 20) + 1}–{Math.min(page * 20, data.total)} of {data.total}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="sm" className="h-8" disabled={page <= 1} onClick={() => setPage(1)}>
                      First
                    </Button>
                    <Button variant="outline" size="sm" className="h-8" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                      Prev
                    </Button>
                    <span className="text-sm px-2">Page {page} of {totalPages}</span>
                    <Button variant="outline" size="sm" className="h-8" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* ─── Add Communication Dialog ─── */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Log Communication</DialogTitle>
            <DialogDescription>Record a new interaction with a student or lead</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={formType} onValueChange={setFormType}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Call">📞 Call</SelectItem>
                    <SelectItem value="Email">📧 Email</SelectItem>
                    <SelectItem value="WhatsApp">💬 WhatsApp</SelectItem>
                    <SelectItem value="In-Person">🤝 In-Person</SelectItem>
                    <SelectItem value="Note">📝 Note</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Direction</Label>
                <Select value={formDirection} onValueChange={setFormDirection}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Inbound">📥 Inbound</SelectItem>
                    <SelectItem value="Outbound">📤 Outbound</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Student (optional)</Label>
              <Select value={formStudentId} onValueChange={setFormStudentId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a student..." />
                </SelectTrigger>
                <SelectContent>
                  {studentsData?.data?.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.firstName} {s.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(formType === 'Email' || formType === 'Note') && (
              <div className="space-y-2">
                <Label>Subject</Label>
                <Input
                  placeholder="Subject line..."
                  value={formSubject}
                  onChange={(e) => setFormSubject(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Content / Notes *</Label>
              <Textarea
                placeholder="Communication details..."
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                rows={4}
              />
            </div>

            {formType === 'Call' && (
              <div className="space-y-2">
                <Label>Duration (minutes)</Label>
                <Input
                  type="number"
                  placeholder="e.g., 15"
                  value={formDuration}
                  onChange={(e) => setFormDuration(e.target.value)}
                  min="0"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Scheduled At (optional)</Label>
              <Input
                type="datetime-local"
                value={formScheduledAt}
                onChange={(e) => setFormScheduledAt(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Set a date to mark this as scheduled</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {createMutation.isPending ? 'Logging...' : 'Log Communication'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Detail Dialog ─── */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          {selectedComm && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  {(() => {
                    const typeConf = TYPE_CONFIG[selectedComm.type] || TYPE_CONFIG.Note
                    const Icon = typeConf.icon
                    return (
                      <div className={`h-10 w-10 rounded-lg ${typeConf.bg} flex items-center justify-center`}>
                        <Icon className={`h-5 w-5 ${typeConf.color}`} />
                      </div>
                    )
                  })()}
                  <div>
                    <DialogTitle>{selectedComm.subject || selectedComm.type}</DialogTitle>
                    <DialogDescription>
                      {formatDate(selectedComm.createdAt)}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Type</p>
                    <Badge variant="outline">{selectedComm.type}</Badge>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Direction</p>
                    <Badge variant="outline" className={DIRECTION_STYLE[selectedComm.direction] || ''}>{selectedComm.direction}</Badge>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Contact</p>
                    <p className="text-sm font-medium">
                      {selectedComm.student ? formatName(selectedComm.student) : selectedComm.lead ? formatName(selectedComm.lead) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Counselor</p>
                    <p className="text-sm font-medium">{selectedComm.counselor.name}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Duration</p>
                    <p className="text-sm">{selectedComm.duration ? `${selectedComm.duration} min` : '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Status</p>
                    <Badge variant="outline" className={STATUS_STYLE[selectedComm.status] || ''}>{selectedComm.status}</Badge>
                  </div>
                </div>
                {selectedComm.scheduledAt && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Scheduled At</p>
                    <p className="text-sm flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{formatDate(selectedComm.scheduledAt)}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Content</p>
                  <div className="rounded-lg border p-3 bg-muted/30 text-sm whitespace-pre-wrap">
                    {selectedComm.content}
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Delete Dialog ─── */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Communication"
        description="Are you sure you want to delete this communication log? This action cannot be undone."
        confirmText="Delete"
        variant="destructive"
        onConfirm={() => selectedComm && deleteMutation.mutate(selectedComm.id)}
      />
    </div>
  )
}

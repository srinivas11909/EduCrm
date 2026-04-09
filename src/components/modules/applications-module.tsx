'use client'

import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  FileText,
  Plus,
  Filter,
  LayoutGrid,
  List,
  ChevronRight,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  MessageSquare,
  X,
  ArrowRight,
  Trash2,
  User,
  GraduationCap,
  Building2,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api'

// ==================== Types ====================

interface StudentOption {
  id: string
  firstName: string
  lastName: string
  email: string
}

interface UniversityOption {
  id: string
  name: string
  country: string
  city?: string | null
}

interface CourseOption {
  id: string
  name: string
  level?: string | null
}

interface ApplicationNote {
  id: string
  content: string
  addedBy?: string | null
  createdAt: string
}

interface Application {
  id: string
  studentId: string
  universityId: string
  courseId?: string | null
  stage: string
  status: string
  appliedDate?: string | null
  deadline?: string | null
  notes?: string | null
  createdAt: string
  updatedAt: string
  student: StudentOption
  university: UniversityOption
  course?: CourseOption | null
  _count?: { applicationNotes: number; commissions: number }
}

interface ApplicationDetail extends Application {
  offerLetter?: string | null
  conditionalOfferNotes?: string | null
  unconditionalOfferNotes?: string | null
  visaAppliedDate?: string | null
  visaApprovedDate?: string | null
  enrolledDate?: string | null
  applicationNotes: ApplicationNote[]
  commissions: unknown[]
}

// ==================== Constants ====================

const STAGES = [
  'Shortlisting',
  'Applied',
  'Conditional Offer',
  'Unconditional Offer',
  'Visa Applied',
  'Visa Approved',
  'Enrolled',
] as const

const STAGE_COLORS: Record<string, string> = {
  Shortlisting: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  Applied: 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  'Conditional Offer': 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  'Unconditional Offer': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Visa Applied': 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800',
  'Visa Approved': 'bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
  Enrolled: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
}

const STAGE_ICON_COLORS: Record<string, string> = {
  Shortlisting: 'text-slate-500',
  Applied: 'text-sky-500',
  'Conditional Offer': 'text-amber-500',
  'Unconditional Offer': 'text-emerald-500',
  'Visa Applied': 'text-violet-500',
  'Visa Approved': 'text-teal-500',
  Enrolled: 'text-emerald-500',
}

function getDeadlineColor(deadline?: string | null): string {
  if (!deadline) return ''
  const days = Math.ceil((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (days < 0) return 'text-red-600 dark:text-red-400'
  if (days < 7) return 'text-red-600 dark:text-red-400 font-semibold'
  if (days < 30) return 'text-amber-600 dark:text-amber-400'
  return 'text-emerald-600 dark:text-emerald-400'
}

function getDeadlineLabel(deadline?: string | null): string {
  if (!deadline) return ''
  const days = Math.ceil((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (days < 0) return `${Math.abs(days)}d overdue`
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `${days}d left`
}

function formatDate(date?: string | null): string {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

// ==================== Component ====================

export function ApplicationsModule() {
  const queryClient = useQueryClient()
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban')
  const [filterStage, setFilterStage] = useState<string>('all')
  const [filterStudent, setFilterStudent] = useState<string>('all')
  const [filterUniversity, setFilterUniversity] = useState<string>('all')
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [selectedApp, setSelectedApp] = useState<ApplicationDetail | null>(null)
  const [showDetailDialog, setShowDetailDialog] = useState(false)
  const [newNote, setNewNote] = useState('')

  // Fetch applications
  const { data: appsData, isLoading: appsLoading } = useQuery({
    queryKey: ['applications', filterStage, filterStudent, filterUniversity],
    queryFn: () => {
      const params: Record<string, string> = { limit: '100' }
      if (filterStage !== 'all') params.stage = filterStage
      if (filterStudent !== 'all') params.studentId = filterStudent
      if (filterUniversity !== 'all') params.universityId = filterUniversity
      return apiGet<{ data: Application[]; total: number }>('/api/applications', params)
    },
  })

  // Fetch students for dropdowns
  const { data: studentsData } = useQuery({
    queryKey: ['students-list'],
    queryFn: () => apiGet<{ data: StudentOption[] }>('/api/students', { limit: '100' }),
  })

  // Fetch universities for dropdowns
  const { data: universitiesData } = useQuery({
    queryKey: ['universities-list'],
    queryFn: () => apiGet<{ data: UniversityOption[] }>('/api/universities', { limit: '100' }),
  })

  const applications = appsData?.data || []
  const students = studentsData?.data || []
  const universities = universitiesData?.data || []

  // Stage counts
  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    STAGES.forEach((s) => (counts[s] = 0))
    applications.forEach((app) => {
      if (counts[app.stage] !== undefined) counts[app.stage]++
    })
    return counts
  }, [applications])

  // Create application mutation
  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost<{ data: Application }>('/api/applications', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] })
      setShowAddDialog(false)
      toast.success('Application created successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to create application'),
  })

  // Update stage mutation
  const updateStageMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      apiPut<{ data: Application }>(`/api/applications/${id}`, { stage }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] })
      if (selectedApp) {
        queryClient.invalidateQueries({ queryKey: ['application', selectedApp.id] })
      }
      toast.success('Stage updated')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update stage'),
  })

  // Delete (withdraw) mutation
  const withdrawMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/applications/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] })
      setShowDetailDialog(false)
      setSelectedApp(null)
      toast.success('Application withdrawn')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to withdraw'),
  })

  // Fetch application detail
  const { data: appDetail } = useQuery({
    queryKey: ['application', selectedApp?.id],
    queryFn: () => apiGet<{ data: ApplicationDetail }>(`/api/applications/${selectedApp!.id}`),
    enabled: !!selectedApp,
  })

  // Add note mutation
  const addNoteMutation = useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) =>
      apiPost(`/api/applications/${id}/notes`, { content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['application', selectedApp?.id] })
      setNewNote('')
      toast.success('Note added')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to add note'),
  })

  const handleMoveStage = (appId: string, currentStage: string, direction: 'next' | 'prev') => {
    const idx = STAGES.indexOf(currentStage as typeof STAGES[number])
    if (idx < 0) return
    const newIdx = direction === 'next' ? idx + 1 : idx - 1
    if (newIdx < 0 || newIdx >= STAGES.length) return
    updateStageMutation.mutate({ id: appId, stage: STAGES[newIdx] })
  }

  const handleOpenDetail = (app: Application) => {
    setSelectedApp(app as ApplicationDetail)
    setShowDetailDialog(true)
  }

  const detail = appDetail?.data

  const filteredApps = useMemo(() => {
    return applications.filter((app) => {
      if (filterStage !== 'all' && app.stage !== filterStage) return false
      return true
    })
  }, [applications, filterStage])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description="Track and manage university applications"
        icon={FileText}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Applications' }]}
        actions={
          <div className="flex gap-2">
            <div className="flex items-center border rounded-lg p-0.5">
              <Button
                variant={viewMode === 'kanban' ? 'default' : 'ghost'}
                size="sm"
                className="h-7 px-2"
                onClick={() => setViewMode('kanban')}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="sm"
                className="h-7 px-2"
                onClick={() => setViewMode('list')}
              >
                <List className="h-3.5 w-3.5" />
              </Button>
            </div>
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setShowAddDialog(true)}>
              <Plus className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">New Application</span>
            </Button>
          </div>
        }
      />

      {/* Stage counts */}
      <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {STAGES.map((stage) => (
          <Card
            key={stage}
            className={`border cursor-pointer transition-all hover:shadow-sm ${filterStage === stage ? 'ring-2 ring-emerald-500 border-emerald-500' : ''}`}
            onClick={() => setFilterStage(filterStage === stage ? 'all' : stage)}
          >
            <CardContent className="p-3 text-center">
              <p className={`text-lg font-bold ${STAGE_ICON_COLORS[stage]}`}>{stageCounts[stage]}</p>
              <p className="text-[10px] text-muted-foreground leading-tight mt-0.5 truncate">{stage}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <Select value={filterStudent} onValueChange={setFilterStudent}>
          <SelectTrigger className="w-[180px] h-8 text-sm">
            <SelectValue placeholder="All Students" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Students</SelectItem>
            {students.map((s) => (
              <SelectItem key={s.id} value={s.id}>{`${s.firstName} ${s.lastName}`}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterUniversity} onValueChange={setFilterUniversity}>
          <SelectTrigger className="w-[200px] h-8 text-sm">
            <SelectValue placeholder="All Universities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Universities</SelectItem>
            {universities.map((u) => (
              <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(filterStudent !== 'all' || filterUniversity !== 'all' || filterStage !== 'all') && (
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => { setFilterStudent('all'); setFilterUniversity('all'); setFilterStage('all') }}>
            <X className="h-3 w-3 mr-1" /> Clear filters
          </Button>
        )}
      </div>

      {/* Loading state */}
      {appsLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4 space-y-3">
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-3 bg-muted rounded w-1/2" />
                <div className="h-3 bg-muted rounded w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Kanban View */}
      {!appsLoading && viewMode === 'kanban' && (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4 min-w-[1200px]">
            {STAGES.map((stage) => {
              const stageApps = filteredApps.filter((a) => a.stage === stage)
              return (
                <div key={stage} className="flex-shrink-0 w-[280px]">
                  <div className="flex items-center gap-2 mb-3">
                    <div className={`h-2 w-2 rounded-full ${stage.includes('Offer') ? 'bg-amber-500' : stage === 'Enrolled' ? 'bg-emerald-500' : stage === 'Applied' ? 'bg-sky-500' : 'bg-slate-400'}`} />
                    <h3 className="text-sm font-semibold text-foreground">{stage}</h3>
                    <Badge variant="secondary" className="ml-auto text-xs h-5 px-1.5">{stageApps.length}</Badge>
                  </div>
                  <ScrollArea className="max-h-[calc(100vh-380px)]">
                    <div className="space-y-2">
                      {stageApps.map((app) => (
                        <AppCard
                          key={app.id}
                          app={app}
                          onClick={() => handleOpenDetail(app)}
                          onMoveNext={() => handleMoveStage(app.id, app.stage, 'next')}
                          onMovePrev={() => handleMoveStage(app.id, app.stage, 'prev')}
                          stageIndex={STAGES.indexOf(app.stage as typeof STAGES[number])}
                        />
                      ))}
                      {stageApps.length === 0 && (
                        <div className="text-center py-8 text-xs text-muted-foreground border border-dashed rounded-lg">
                          No applications
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* List View */}
      {!appsLoading && viewMode === 'list' && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>University</TableHead>
                  <TableHead className="hidden md:table-cell">Course</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead className="hidden sm:table-cell">Deadline</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredApps.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      No applications found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredApps.map((app) => (
                    <TableRow key={app.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleOpenDetail(app)}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-7 w-7 rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 text-xs font-bold shrink-0">
                            {app.student.firstName?.[0]}{app.student.lastName?.[0]}
                          </div>
                          <div>
                            <p className="text-sm font-medium">{app.student.firstName} {app.student.lastName}</p>
                            <p className="text-xs text-muted-foreground">{app.student.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm font-medium">{app.university.name}</p>
                          <p className="text-xs text-muted-foreground">{app.university.country}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <span className="text-sm">{app.course?.name || '—'}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs ${STAGE_COLORS[app.stage] || ''}`}>
                          {app.stage}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {app.deadline ? (
                          <div className="flex items-center gap-1.5">
                            <Clock className={`h-3.5 w-3.5 ${getDeadlineColor(app.deadline)}`} />
                            <span className={`text-xs ${getDeadlineColor(app.deadline)}`}>
                              {getDeadlineLabel(app.deadline)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={app.status === 'Active' ? 'default' : 'secondary'} className="text-xs">
                          {app.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={(e) => { e.stopPropagation(); handleMoveStage(app.id, app.stage, 'next') }}
                            disabled={STAGES.indexOf(app.stage as typeof STAGES[number]) >= STAGES.length - 1}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* ==================== Add Application Dialog ==================== */}
      <AddApplicationDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        students={students}
        universities={universities}
        onSubmit={(data) => createMutation.mutate(data)}
        isSubmitting={createMutation.isPending}
      />

      {/* ==================== Application Detail Dialog ==================== */}
      <Dialog open={showDetailDialog} onOpenChange={(open) => { if (!open) { setShowDetailDialog(false); setSelectedApp(null) } }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Application Details
              {detail && (
                <Badge variant="outline" className={`text-xs ${STAGE_COLORS[detail.stage] || ''}`}>
                  {detail.stage}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              {detail ? `${detail.student.firstName} ${detail.student.lastName} — ${detail.university.name}` : 'Loading...'}
            </DialogDescription>
          </DialogHeader>

          {detail ? (
            <ScrollArea className="flex-1 pr-4">
              <div className="space-y-6">
                {/* Stage Progression */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold">Stage Progression</h4>
                  <div className="flex items-center gap-1 flex-wrap">
                    {STAGES.map((stage, idx) => {
                      const currentIdx = STAGES.indexOf(detail.stage as typeof STAGES[number])
                      const isActive = stage === detail.stage
                      const isCompleted = idx < currentIdx
                      return (
                        <div key={stage} className="flex items-center">
                          <button
                            className={`px-2 py-1 rounded text-[10px] font-medium transition-all ${
                              isActive
                                ? STAGE_COLORS[stage]
                                : isCompleted
                                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400'
                                  : 'bg-muted text-muted-foreground'
                            }`}
                            onClick={() => updateStageMutation.mutate({ id: detail.id, stage })}
                            disabled={updateStageMutation.isPending}
                          >
                            {stage}
                          </button>
                          {idx < STAGES.length - 1 && (
                            <ChevronRight className="h-3 w-3 text-muted-foreground mx-0.5" />
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>

                <Separator />

                {/* Key Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1"><User className="h-3 w-3" /> Student</p>
                    <p className="text-sm font-medium">{detail.student.firstName} {detail.student.lastName}</p>
                    <p className="text-xs text-muted-foreground">{detail.student.email}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1"><Building2 className="h-3 w-3" /> University</p>
                    <p className="text-sm font-medium">{detail.university.name}</p>
                    <p className="text-xs text-muted-foreground">{detail.university.city}, {detail.university.country}</p>
                  </div>
                  {detail.course && (
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground flex items-center gap-1"><GraduationCap className="h-3 w-3" /> Course</p>
                      <p className="text-sm font-medium">{detail.course.name}</p>
                      <p className="text-xs text-muted-foreground">{detail.course.level}</p>
                    </div>
                  )}
                </div>

                {/* Key Dates */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-1"><Calendar className="h-4 w-4" /> Key Dates</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      { label: 'Applied', value: detail.appliedDate },
                      { label: 'Deadline', value: detail.deadline },
                      { label: 'Visa Applied', value: detail.visaAppliedDate },
                      { label: 'Visa Approved', value: detail.visaApprovedDate },
                      { label: 'Enrolled', value: detail.enrolledDate },
                    ].map((d) => (
                      <div key={d.label} className="bg-muted/50 rounded-lg p-2.5">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{d.label}</p>
                        <p className={`text-xs font-medium mt-0.5 ${d.label === 'Deadline' ? getDeadlineColor(d.value) : ''}`}>
                          {d.label === 'Deadline' && d.value ? `${getDeadlineLabel(d.value)} — ` : ''}
                          {formatDate(d.value)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Offer Details */}
                {(detail.conditionalOfferNotes || detail.unconditionalOfferNotes) && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-semibold">Offer Details</h4>
                    {detail.conditionalOfferNotes && (
                      <div className="bg-amber-50 dark:bg-amber-950/20 rounded-lg p-3 border border-amber-200 dark:border-amber-800">
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 mb-1">Conditional Offer Notes</p>
                        <p className="text-xs text-amber-800 dark:text-amber-200 whitespace-pre-wrap">{detail.conditionalOfferNotes}</p>
                      </div>
                    )}
                    {detail.unconditionalOfferNotes && (
                      <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-lg p-3 border border-emerald-200 dark:border-emerald-800">
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-1">Unconditional Offer Notes</p>
                        <p className="text-xs text-emerald-800 dark:text-emerald-200 whitespace-pre-wrap">{detail.unconditionalOfferNotes}</p>
                      </div>
                    )}
                  </div>
                )}

                <Separator />

                {/* Notes Section */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-1">
                    <MessageSquare className="h-4 w-4" /> Notes
                    {detail.applicationNotes.length > 0 && (
                      <Badge variant="secondary" className="text-xs h-5 px-1.5">{detail.applicationNotes.length}</Badge>
                    )}
                  </h4>

                  <div className="flex gap-2">
                    <Textarea
                      placeholder="Add a note..."
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      className="min-h-[60px] text-sm"
                    />
                    <Button
                      size="sm"
                      className="shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white"
                      onClick={() => {
                        if (newNote.trim()) {
                          addNoteMutation.mutate({ id: detail.id, content: newNote.trim() })
                        }
                      }}
                      disabled={!newNote.trim() || addNoteMutation.isPending}
                    >
                      Add
                    </Button>
                  </div>

                  {detail.applicationNotes.length > 0 && (
                    <ScrollArea className="max-h-48">
                      <div className="space-y-2">
                        {detail.applicationNotes.map((note) => (
                          <div key={note.id} className="bg-muted/50 rounded-lg p-3">
                            <p className="text-xs">{note.content}</p>
                            <p className="text-[10px] text-muted-foreground mt-1.5">{formatDate(note.createdAt)}</p>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  )}
                </div>
              </div>
            </ScrollArea>
          ) : (
            <div className="flex items-center justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
            </div>
          )}

          {detail && (
            <DialogFooter className="border-t pt-4">
              <Button
                variant="destructive"
                size="sm"
                onClick={() => withdrawMutation.mutate(detail.id)}
                disabled={withdrawMutation.isPending}
              >
                <Trash2 className="h-3.5 w-3.5 mr-1" /> Withdraw
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ==================== App Card (Kanban) ====================

function AppCard({
  app,
  onClick,
  onMoveNext,
  onMovePrev,
  stageIndex,
}: {
  app: Application
  onClick: () => void
  onMoveNext: () => void
  onMovePrev: () => void
  stageIndex: number
}) {
  return (
    <Card
      className="cursor-pointer hover:shadow-md transition-all border hover:border-emerald-300 dark:hover:border-emerald-700 group"
      onClick={onClick}
    >
      <CardContent className="p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">{app.student.firstName} {app.student.lastName}</p>
            <p className="text-xs text-muted-foreground truncate">{app.university.name}</p>
          </div>
          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={(e) => { e.stopPropagation(); onMovePrev() }}
              disabled={stageIndex <= 0}
            >
              <ChevronRight className="h-3.5 w-3.5 rotate-180" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={(e) => { e.stopPropagation(); onMoveNext() }}
              disabled={stageIndex >= STAGES.length - 1}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {app.course && (
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <GraduationCap className="h-3 w-3" />
            {app.course.name}
          </p>
        )}

        {app.deadline && (
          <div className="flex items-center gap-1.5">
            <AlertTriangle className={`h-3 w-3 ${getDeadlineColor(app.deadline)}`} />
            <span className={`text-xs font-medium ${getDeadlineColor(app.deadline)}`}>
              {getDeadlineLabel(app.deadline)} — {formatDate(app.deadline)}
            </span>
          </div>
        )}

        {app._count && app._count.applicationNotes > 0 && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <MessageSquare className="h-3 w-3" /> {app._count.applicationNotes} notes
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ==================== Add Application Dialog ====================

function AddApplicationDialog({
  open,
  onOpenChange,
  students,
  universities,
  onSubmit,
  isSubmitting,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  students: StudentOption[]
  universities: UniversityOption[]
  onSubmit: (data: Record<string, unknown>) => void
  isSubmitting: boolean
}) {
  const [form, setForm] = useState({
    studentId: '',
    universityId: '',
    courseId: '',
    stage: 'Shortlisting',
    deadline: '',
    notes: '',
  })

  const { data: coursesData } = useQuery({
    queryKey: ['university-courses', form.universityId],
    queryFn: () => apiGet<{ data: CourseOption[] }>(`/api/universities/${form.universityId}/courses`),
    enabled: !!form.universityId,
  })

  const courses = coursesData?.data || []

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.studentId || !form.universityId) return
    onSubmit({
      studentId: form.studentId,
      universityId: form.universityId,
      courseId: form.courseId || null,
      stage: form.stage,
      deadline: form.deadline || null,
      notes: form.notes || null,
    })
    setForm({ studentId: '', universityId: '', courseId: '', stage: 'Shortlisting', deadline: '', notes: '' })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New Application</DialogTitle>
          <DialogDescription>Create a new university application for a student.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Student *</Label>
            <Select value={form.studentId} onValueChange={(v) => setForm((f) => ({ ...f, studentId: v }))}>
              <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>University *</Label>
            <Select value={form.universityId} onValueChange={(v) => setForm((f) => ({ ...f, universityId: v, courseId: '' }))}>
              <SelectTrigger><SelectValue placeholder="Select university" /></SelectTrigger>
              <SelectContent>
                {universities.map((u) => (
                  <SelectItem key={u.id} value={u.id}>{u.name} — {u.country}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {form.universityId && (
            <div className="space-y-2">
              <Label>Course</Label>
              <Select value={form.courseId} onValueChange={(v) => setForm((f) => ({ ...f, courseId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select course (optional)" /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name} {c.level ? `(${c.level})` : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-2">
            <Label>Initial Stage</Label>
            <Select value={form.stage} onValueChange={(v) => setForm((f) => ({ ...f, stage: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {STAGES.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Deadline</Label>
            <Input type="date" value={form.deadline} onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Any initial notes..." />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white" disabled={isSubmitting || !form.studentId || !form.universityId}>
              {isSubmitting ? 'Creating...' : 'Create Application'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

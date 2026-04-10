'use client'

import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  CheckSquare, Plus, Filter, Eye, Trash2, Edit3, AlertTriangle,
  LayoutGrid, List, Clock, User, Bot, ChevronRight, Calendar,
  ArrowUpDown, MoreHorizontal,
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
import { Separator } from '@/components/ui/separator'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api'

// ─── Types ───────────────────────────────────────────────────────────
interface Task {
  id: string
  title: string
  description: string | null
  studentId: string | null
  counselorId: string
  createdBy: string | null
  priority: string
  status: string
  dueDate: string | null
  completedAt: string | null
  type: string | null
  isAutoCreated: boolean
  escalated: boolean
  escalatedAt: string | null
  escalatedTo: string | null
  createdAt: string
  updatedAt: string
  student: { id: string; firstName: string; lastName: string } | null
  assignedTo: { id: string; name: string } | null
  creator: { id: string; name: string } | null
}

interface OverdueTask extends Task {
  daysOverdue: number
}

interface Counselor {
  id: string
  name: string
  email: string
  role: string
}

interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
}

// ─── Helpers ─────────────────────────────────────────────────────────
const PRIORITY_CONFIG: Record<string, { color: string; bg: string; border: string }> = {
  Urgent: { color: 'text-red-700', bg: 'bg-red-100 dark:bg-red-950/50', border: 'border-red-200' },
  High: { color: 'text-amber-700', bg: 'bg-amber-100 dark:bg-amber-950/50', border: 'border-amber-200' },
  Medium: { color: 'text-sky-700', bg: 'bg-sky-100 dark:bg-sky-950/50', border: 'border-sky-200' },
  Low: { color: 'text-gray-600', bg: 'bg-gray-100 dark:bg-gray-800/50', border: 'border-gray-200' },
}

const STATUS_CONFIG: Record<string, { color: string; bg: string; border: string }> = {
  Pending: { color: 'text-gray-600', bg: 'bg-gray-100 dark:bg-gray-800/50', border: 'border-gray-200' },
  'In Progress': { color: 'text-sky-700', bg: 'bg-sky-100 dark:bg-sky-950/50', border: 'border-sky-200' },
  Completed: { color: 'text-emerald-700', bg: 'bg-emerald-100 dark:bg-emerald-950/50', border: 'border-emerald-200' },
  Overdue: { color: 'text-red-700', bg: 'bg-red-100 dark:bg-red-950/50', border: 'border-red-200' },
  Cancelled: { color: 'text-gray-500', bg: 'bg-gray-100 dark:bg-gray-800/50', border: 'border-gray-200' },
}

const TYPE_ICONS: Record<string, string> = {
  'Follow-up': '🔄',
  'Application Deadline': '📅',
  'Document Review': '📄',
  'Visa Appointment': '🛂',
  Custom: '✏️',
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatRelativeDate(dateStr: string | null) {
  if (!dateStr) return ''
  const now = new Date()
  const date = new Date(dateStr)
  const diffDays = Math.floor((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return `${Math.abs(diffDays)}d overdue`
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Tomorrow'
  return `${diffDays}d left`
}

// ─── Component ───────────────────────────────────────────────────────
export function TasksModule() {
  const queryClient = useQueryClient()

  // View state
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban')
  const [activeFilter, setActiveFilter] = useState<'all' | 'my' | 'overdue'>('all')

  // List view pagination
  const [listPage, setListPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('__all__')
  const [priorityFilter, setPriorityFilter] = useState('__all__')

  // Dialogs
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [showDetailDialog, setShowDetailDialog] = useState(false)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)

  // Add form
  const [formTitle, setFormTitle] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formCounselorId, setFormCounselorId] = useState('')
  const [formStudentId, setFormStudentId] = useState('')
  const [formPriority, setFormPriority] = useState('Medium')
  const [formType, setFormType] = useState('')
  const [formDueDate, setFormDueDate] = useState('')

  // Edit form
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editPriority, setEditPriority] = useState('')
  const [editDueDate, setEditDueDate] = useState('')
  const [editStatus, setEditStatus] = useState('')

  // Fetch overdue tasks
  const { data: overdueData } = useQuery<{ data: OverdueTask[]; count: number }>({
    queryKey: ['tasks-overdue'],
    queryFn: () => apiGet('/api/tasks/overdue'),
    refetchInterval: 60000,
  })

  // Fetch all tasks (for kanban and "all" view)
  const { data: allTasksData, isLoading: tasksLoading } = useQuery<PaginatedResponse<Task>>({
    queryKey: ['tasks-all', statusFilter, priorityFilter],
    queryFn: () => {
      const params: Record<string, string> = { page: '1', limit: '100' }
      if (statusFilter !== '__all__') params.status = statusFilter
      if (priorityFilter !== '__all__') params.priority = priorityFilter
      return apiGet('/api/tasks?' + new URLSearchParams(params).toString())
    },
    enabled: activeFilter === 'all' || activeFilter === 'overdue' || viewMode === 'kanban',
  })

  // Fetch my tasks
  const { data: myTasksData, isLoading: myTasksLoading } = useQuery<PaginatedResponse<Task>>({
    queryKey: ['tasks-my'],
    queryFn: () => apiGet('/api/tasks?page=1&limit=100'),
    enabled: activeFilter === 'my',
  })

  // List view paginated tasks
  const { data: listData, isLoading: listLoading } = useQuery<PaginatedResponse<Task>>({
    queryKey: ['tasks-list', listPage, statusFilter, priorityFilter],
    queryFn: () => {
      const params: Record<string, string> = { page: String(listPage), limit: '20' }
      if (statusFilter !== '__all__') params.status = statusFilter
      if (priorityFilter !== '__all__') params.priority = priorityFilter
      return apiGet('/api/tasks?' + new URLSearchParams(params).toString())
    },
    enabled: viewMode === 'list',
  })

  // Fetch counselors
  const { data: counselorsData } = useQuery<{ counselors: Counselor[] }>({
    queryKey: ['counselors-dropdown'],
    queryFn: () => apiGet('/api/auth/counselors'),
  })

  // Fetch students
  const { data: studentsData } = useQuery<PaginatedResponse<{ id: string; firstName: string; lastName: string }>>({
    queryKey: ['students-tasks-dropdown'],
    queryFn: () => apiGet('/api/students?limit=100'),
  })

  // Create task mutation
  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost('/api/tasks', body),
    onSuccess: () => {
      toast.success('Task created successfully')
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['tasks-overdue'] })
      setShowAddDialog(false)
      resetForm()
    },
    onError: () => toast.error('Failed to create task'),
  })

  // Update task mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => apiPut(`/api/tasks/${id}`, body),
    onSuccess: () => {
      toast.success('Task updated')
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['tasks-overdue'] })
      setShowDetailDialog(false)
      setShowEditDialog(false)
    },
    onError: () => toast.error('Failed to update task'),
  })

  // Delete task mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/tasks/${id}`),
    onSuccess: () => {
      toast.success('Task deleted')
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['tasks-overdue'] })
      setShowDeleteDialog(false)
      setSelectedTask(null)
    },
    onError: () => toast.error('Failed to delete task'),
  })

  const resetForm = () => {
    setFormTitle('')
    setFormDescription('')
    setFormCounselorId('')
    setFormStudentId('')
    setFormPriority('Medium')
    setFormType('')
    setFormDueDate('')
  }

  const handleCreate = useCallback(() => {
    if (!formTitle.trim()) {
      toast.error('Task title is required')
      return
    }
    createMutation.mutate({
      title: formTitle,
      description: formDescription || undefined,
      counselorId: formCounselorId || undefined,
      studentId: formStudentId || undefined,
      priority: formPriority,
      type: formType || undefined,
      dueDate: formDueDate || undefined,
    })
  }, [formTitle, formDescription, formCounselorId, formStudentId, formPriority, formType, formDueDate, createMutation])

  const handleStatusChange = (task: Task, newStatus: string) => {
    updateMutation.mutate({ id: task.id, body: { status: newStatus } })
  }

  const openEdit = (task: Task) => {
    setSelectedTask(task)
    setEditTitle(task.title)
    setEditDescription(task.description || '')
    setEditPriority(task.priority)
    setEditDueDate(task.dueDate ? task.dueDate.split('T')[0] : '')
    setEditStatus(task.status)
    setShowEditDialog(true)
  }

  const handleEdit = useCallback(() => {
    if (!selectedTask || !editTitle.trim()) return
    updateMutation.mutate({
      id: selectedTask.id,
      body: {
        title: editTitle,
        description: editDescription || undefined,
        priority: editPriority,
        dueDate: editDueDate || undefined,
        status: editStatus,
      },
    })
  }, [selectedTask, editTitle, editDescription, editPriority, editDueDate, editStatus, updateMutation])

  // Kanban columns
  const tasks = activeFilter === 'my' ? myTasksData?.data || [] : allTasksData?.data || []
  const kanbanColumns = [
    { key: 'Pending', label: 'Pending', color: 'border-t-gray-400' },
    { key: 'In Progress', label: 'In Progress', color: 'border-t-sky-500' },
    { key: 'Completed', label: 'Completed', color: 'border-t-emerald-500' },
    { key: 'Overdue', label: 'Overdue', color: 'border-t-red-500' },
  ]

  const overdueTasks = overdueData?.data || []
  const overdueCount = overdueData?.count || 0

  const listTotalPages = listData ? Math.ceil(listData.total / 20) : 1

  // Stats
  const stats = {
    total: allTasksData?.total || 0,
    pending: (allTasksData?.data || []).filter((t) => t.status === 'Pending').length,
    inProgress: (allTasksData?.data || []).filter((t) => t.status === 'In Progress').length,
    completed: (allTasksData?.data || []).filter((t) => t.status === 'Completed').length,
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Manage tasks and reminders for your team"
        icon={CheckSquare}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Tasks' }]}
        actions={
          <div className="flex gap-2">
            {/* View toggle */}
            <div className="flex border rounded-md">
              <Button variant={viewMode === 'kanban' ? 'default' : 'ghost'} size="sm" className="h-9 px-3 rounded-r-none" onClick={() => setViewMode('kanban')}>
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button variant={viewMode === 'list' ? 'default' : 'ghost'} size="sm" className="h-9 px-3 rounded-l-none" onClick={() => setViewMode('list')}>
                <List className="h-4 w-4" />
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={() => { resetForm(); setShowAddDialog(true) }} className="bg-emerald-600 hover:bg-emerald-700 text-white border-0">
              <Plus className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">New Task</span>
            </Button>
          </div>
        }
      />

      {/* Overdue Alert Section */}
      {overdueCount > 0 && (
        <Card className="border-red-200 bg-red-50/50 dark:bg-red-950/20 dark:border-red-900">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              <h3 className="font-semibold text-red-700 dark:text-red-400">{overdueCount} Overdue Task{overdueCount > 1 ? 's' : ''}</h3>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {overdueTasks.slice(0, 5).map((task) => (
                <div key={task.id} className="flex items-center gap-3 bg-white dark:bg-gray-900/50 rounded-lg px-3 py-2 border border-red-100 dark:border-red-900/50 cursor-pointer hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors" onClick={() => { setSelectedTask(task); setShowDetailDialog(true) }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{task.title}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                      <span>{task.assignedTo?.name || '—'}</span>
                      {task.student && <span>• {task.student.firstName} {task.student.lastName}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline" className={`text-xs ${PRIORITY_CONFIG[task.priority]?.bg} ${PRIORITY_CONFIG[task.priority]?.color} ${PRIORITY_CONFIG[task.priority]?.border}`}>
                      {task.priority}
                    </Badge>
                    <Badge variant="outline" className="text-xs bg-red-100 text-red-700 border-red-200">
                      {task.daysOverdue}d overdue
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Tasks', count: stats.total, color: 'text-emerald-600', icon: CheckSquare, bg: 'bg-emerald-100 dark:bg-emerald-950/50' },
          { label: 'Pending', count: stats.pending, color: 'text-gray-600', icon: Clock, bg: 'bg-gray-100 dark:bg-gray-800/50' },
          { label: 'In Progress', count: stats.inProgress, color: 'text-sky-600', icon: ArrowUpDown, bg: 'bg-sky-100 dark:bg-sky-950/50' },
          { label: 'Completed', count: stats.completed, color: 'text-emerald-600', icon: CheckSquare, bg: 'bg-emerald-100 dark:bg-emerald-950/50' },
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

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {[
          { key: 'all', label: 'All Tasks' },
          { key: 'my', label: 'My Tasks' },
          { key: 'overdue', label: 'Overdue' },
        ].map((tab) => (
          <Button
            key={tab.key}
            variant={activeFilter === tab.key ? 'default' : 'outline'}
            size="sm"
            className={activeFilter === tab.key ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''}
            onClick={() => setActiveFilter(tab.key as 'all' | 'my' | 'overdue')}
          >
            {tab.label}
            {tab.key === 'overdue' && overdueCount > 0 && (
              <Badge className="ml-1.5 bg-red-500 text-white text-xs px-1.5 py-0">{overdueCount}</Badge>
            )}
          </Button>
        ))}
      </div>

      {/* ─── Kanban View ─── */}
      {viewMode === 'kanban' && (
        tasksLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-96 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {kanbanColumns.map((col) => {
              const columnTasks = tasks.filter((t) => t.status === col.key)
              return (
                <div key={col.key} className={`rounded-xl border bg-card border-t-4 ${col.color} shadow-sm flex flex-col`}>
                  <div className="px-4 py-3 border-b flex items-center justify-between">
                    <h3 className="font-semibold text-sm">{col.label}</h3>
                    <Badge variant="secondary" className="text-xs">{columnTasks.length}</Badge>
                  </div>
                  <ScrollArea className="flex-1 max-h-[500px]">
                    <div className="p-3 space-y-2">
                      {columnTasks.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-4">No tasks</p>
                      ) : (
                        columnTasks.map((task) => (
                          <div
                            key={task.id}
                            className="p-3 rounded-lg border bg-background hover:shadow-sm cursor-pointer transition-all hover:border-emerald-300 dark:hover:border-emerald-800"
                            onClick={() => { setSelectedTask(task); setShowDetailDialog(true) }}
                          >
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <p className="text-sm font-medium leading-tight line-clamp-2">{task.title}</p>
                              {task.isAutoCreated && (
                                <span className="shrink-0 mt-0.5" title="Auto-created">
                                  <Bot className="h-3.5 w-3.5 text-purple-500" />
                                </span>
                              )}
                            </div>
                            {task.student && (
                              <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {task.student.firstName} {task.student.lastName}
                              </p>
                            )}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${PRIORITY_CONFIG[task.priority]?.bg} ${PRIORITY_CONFIG[task.priority]?.color} ${PRIORITY_CONFIG[task.priority]?.border}`}>
                                  {task.priority}
                                </Badge>
                                {task.type && (
                                  <span className="text-xs" title={task.type}>{TYPE_ICONS[task.type] || '📌'}</span>
                                )}
                              </div>
                              {task.dueDate && (
                                <span className={`text-[10px] flex items-center gap-0.5 ${
                                  col.key === 'Overdue' ? 'text-red-600' :
                                  new Date(task.dueDate) < new Date() ? 'text-amber-600' :
                                  'text-muted-foreground'
                                }`}>
                                  <Calendar className="h-3 w-3" />
                                  {formatRelativeDate(task.dueDate)}
                                </span>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </div>
              )
            })}
          </div>
        )
      )}

      {/* ─── List View ─── */}
      {viewMode === 'list' && (
        <>
          {/* Filters */}
          <Card className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setListPage(1) }}>
                  <SelectTrigger className="h-9 w-full sm:w-[160px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Statuses</SelectItem>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="In Progress">In Progress</SelectItem>
                    <SelectItem value="Completed">Completed</SelectItem>
                    <SelectItem value="Overdue">Overdue</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={priorityFilter} onValueChange={(v) => { setPriorityFilter(v); setListPage(1) }}>
                  <SelectTrigger className="h-9 w-full sm:w-[140px]">
                    <SelectValue placeholder="Priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Priorities</SelectItem>
                    <SelectItem value="Urgent">Urgent</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="Low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm">
            <CardContent className="p-0">
              {listLoading ? (
                <div className="p-6 space-y-4">
                  {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : !listData?.data?.length ? (
                <div className="p-12 text-center">
                  <CheckSquare className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-medium">No tasks found</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead>Task</TableHead>
                          <TableHead className="hidden sm:table-cell">Assignee</TableHead>
                          <TableHead className="hidden md:table-cell">Student</TableHead>
                          <TableHead>Priority</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="hidden lg:table-cell">Due Date</TableHead>
                          <TableHead className="hidden xl:table-cell">Type</TableHead>
                          <TableHead className="w-[90px]">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {listData.data.map((task) => (
                          <TableRow key={task.id} className="cursor-pointer hover:bg-muted/30" onClick={() => { setSelectedTask(task); setShowDetailDialog(true) }}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {task.isAutoCreated && <Bot className="h-3.5 w-3.5 text-purple-500 shrink-0" />}
                                <span className="text-sm font-medium">{task.title}</span>
                              </div>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                              {task.assignedTo?.name || '—'}
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                              {task.student ? `${task.student.firstName} ${task.student.lastName}` : '—'}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={`text-xs ${PRIORITY_CONFIG[task.priority]?.bg} ${PRIORITY_CONFIG[task.priority]?.color} ${PRIORITY_CONFIG[task.priority]?.border}`}>
                                {task.priority}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={`text-xs ${STATUS_CONFIG[task.status]?.bg} ${STATUS_CONFIG[task.status]?.color} ${STATUS_CONFIG[task.status]?.border}`}>
                                {task.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{formatDate(task.dueDate)}</TableCell>
                            <TableCell className="hidden xl:table-cell">
                              {task.type && (
                                <Badge variant="outline" className="text-xs">
                                  {TYPE_ICONS[task.type]} {task.type}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(task)}>
                                  <Edit3 className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => { setSelectedTask(task); setShowDeleteDialog(true) }}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  {listTotalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t">
                      <span className="text-sm text-muted-foreground">
                        {((listPage - 1) * 20) + 1}–{Math.min(listPage * 20, listData.total)} of {listData.total}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button variant="outline" size="sm" className="h-8" disabled={listPage <= 1} onClick={() => setListPage(1)}>First</Button>
                        <Button variant="outline" size="sm" className="h-8" disabled={listPage <= 1} onClick={() => setListPage(listPage - 1)}>Prev</Button>
                        <span className="text-sm px-2">Page {listPage}</span>
                        <Button variant="outline" size="sm" className="h-8" disabled={listPage >= listTotalPages} onClick={() => setListPage(listPage + 1)}>Next</Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* ─── Add Task Dialog ─── */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New Task</DialogTitle>
            <DialogDescription>Add a task and assign it to a team member</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label>Title *</Label>
              <Input placeholder="Task title..." value={formTitle} onChange={(e) => setFormTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea placeholder="Task details..." value={formDescription} onChange={(e) => setFormDescription(e.target.value)} rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Assign To</Label>
                <Select value={formCounselorId} onValueChange={setFormCounselorId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select counselor..." />
                  </SelectTrigger>
                  <SelectContent>
                    {counselorsData?.counselors?.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Link to Student</Label>
                <Select value={formStudentId} onValueChange={setFormStudentId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Optional..." />
                  </SelectTrigger>
                  <SelectContent>
                    {studentsData?.data?.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={formPriority} onValueChange={setFormPriority}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Low">Low</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                    <SelectItem value="Urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={formType} onValueChange={setFormType}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Optional..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Follow-up">🔄 Follow-up</SelectItem>
                    <SelectItem value="Application Deadline">📅 App Deadline</SelectItem>
                    <SelectItem value="Document Review">📄 Doc Review</SelectItem>
                    <SelectItem value="Visa Appointment">🛂 Visa Appt</SelectItem>
                    <SelectItem value="Custom">✏️ Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Due Date</Label>
                <Input type="date" value={formDueDate} onChange={(e) => setFormDueDate(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {createMutation.isPending ? 'Creating...' : 'Create Task'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Task Detail Dialog ─── */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          {selectedTask && (
            <>
              <DialogHeader>
                <div className="flex items-start gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <DialogTitle>{selectedTask.title}</DialogTitle>
                      {selectedTask.isAutoCreated && (
                        <Badge variant="outline" className="text-xs bg-purple-100 text-purple-700 border-purple-200">
                          <Bot className="h-3 w-3 mr-1" /> Auto
                        </Badge>
                      )}
                    </div>
                    <DialogDescription>
                      Created {formatDate(selectedTask.createdAt)} by {selectedTask.creator?.name || 'System'}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Status</p>
                    <Badge variant="outline" className={`text-xs ${STATUS_CONFIG[selectedTask.status]?.bg} ${STATUS_CONFIG[selectedTask.status]?.color} ${STATUS_CONFIG[selectedTask.status]?.border}`}>
                      {selectedTask.status}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Priority</p>
                    <Badge variant="outline" className={`text-xs ${PRIORITY_CONFIG[selectedTask.priority]?.bg} ${PRIORITY_CONFIG[selectedTask.priority]?.color} ${PRIORITY_CONFIG[selectedTask.priority]?.border}`}>
                      {selectedTask.priority}
                    </Badge>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Assigned To</p>
                    <p className="text-sm font-medium">{selectedTask.assignedTo?.name || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Student</p>
                    <p className="text-sm font-medium">
                      {selectedTask.student ? `${selectedTask.student.firstName} ${selectedTask.student.lastName}` : '—'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Type</p>
                    <p className="text-sm">{selectedTask.type ? `${TYPE_ICONS[selectedTask.type] || '📌'} ${selectedTask.type}` : '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Due Date</p>
                    <p className="text-sm">{formatDate(selectedTask.dueDate)}</p>
                    {selectedTask.dueDate && selectedTask.status !== 'Completed' && (
                      <p className={`text-xs mt-0.5 ${new Date(selectedTask.dueDate) < new Date() ? 'text-red-600' : 'text-muted-foreground'}`}>
                        {formatRelativeDate(selectedTask.dueDate)}
                      </p>
                    )}
                  </div>
                </div>
                {selectedTask.description && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Description</p>
                    <div className="rounded-lg border p-3 bg-muted/30 text-sm whitespace-pre-wrap">
                      {selectedTask.description}
                    </div>
                  </div>
                )}
                {selectedTask.completedAt && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Completed At</p>
                    <p className="text-sm flex items-center gap-1"><CheckSquare className="h-3.5 w-3.5 text-emerald-600" />{formatDate(selectedTask.completedAt)}</p>
                  </div>
                )}
              </div>
              <Separator />
              {/* Status Actions */}
              {selectedTask.status !== 'Completed' && selectedTask.status !== 'Cancelled' && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground font-medium">Change Status</p>
                  <div className="flex gap-2 flex-wrap">
                    {selectedTask.status === 'Pending' && (
                      <Button size="sm" variant="outline" className="border-sky-200 text-sky-700 hover:bg-sky-50" onClick={() => handleStatusChange(selectedTask, 'In Progress')}>
                        Start Progress
                      </Button>
                    )}
                    {(selectedTask.status === 'Pending' || selectedTask.status === 'In Progress' || selectedTask.status === 'Overdue') && (
                      <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => handleStatusChange(selectedTask, 'Completed')}>
                        Mark Complete
                      </Button>
                    )}
                  </div>
                </div>
              )}
              <Separator />
              {/* Edit/Delete */}
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={() => { setShowDetailDialog(false); openEdit(selectedTask) }}>
                  <Edit3 className="h-4 w-4 mr-1.5" />
                  Edit Task
                </Button>
                <Button variant="outline" size="sm" className="flex-1 text-red-600 border-red-200 hover:bg-red-50" onClick={() => { setShowDetailDialog(false); setShowDeleteDialog(true) }}>
                  <Trash2 className="h-4 w-4 mr-1.5" />
                  Delete
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Edit Task Dialog ─── */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
            <DialogDescription>Update task details</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label>Title *</Label>
              <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} rows={3} />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={editPriority} onValueChange={setEditPriority}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Low">Low</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                    <SelectItem value="Urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={editStatus} onValueChange={setEditStatus}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="In Progress">In Progress</SelectItem>
                    <SelectItem value="Completed">Completed</SelectItem>
                    <SelectItem value="Overdue">Overdue</SelectItem>
                    <SelectItem value="Cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Due Date</Label>
                <Input type="date" value={editDueDate} onChange={(e) => setEditDueDate(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>Cancel</Button>
            <Button onClick={handleEdit} disabled={updateMutation.isPending} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Delete Dialog ─── */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Task"
        description={`Are you sure you want to delete "${selectedTask?.title}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="destructive"
        onConfirm={() => selectedTask && deleteMutation.mutate(selectedTask.id)}
      />
    </div>
  )
}

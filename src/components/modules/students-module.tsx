'use client'

import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  GraduationCap, Plus, Download, Search, ChevronLeft, ChevronRight,
  Phone, Mail, X, MoreHorizontal, Trash2, ExternalLink,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'
import { StatusBadge } from '@/components/shared/status-badge'
import { TableSkeleton, CardSkeleton } from '@/components/shared/loading-skeleton'
import { apiGet, apiPost, apiDelete } from '@/lib/api'
import { StudentDetail } from './student-detail'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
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

// ─── Types ───────────────────────────────────────────────────────────

interface StudentListItem {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  nationality: string | null
  status: string
  counselorId: string | null
  passportNumber: string | null
  branchId: string | null
  createdAt: string
  branch: { id: string; name: string } | null
  lead: { id: string } | null
  _count: {
    applications: number
    documents: number
    communications: number
    payments: number
  }
}

const STUDENT_STATUSES = ['All', 'Active', 'Inactive', 'Graduated', 'Deferred', 'Withdrawn']

const STATUS_STYLES: Record<string, string> = {
  'Active': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Inactive': 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700',
  'Graduated': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Deferred': 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  'Withdrawn': 'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
}

// ─── Student Form ────────────────────────────────────────────────────

interface StudentFormData {
  firstName: string
  lastName: string
  email: string
  phone: string
  secondaryPhone: string
  dateOfBirth: string
  gender: string
  nationality: string
  passportNumber: string
  passportExpiry: string
}

const EMPTY_STUDENT_FORM: StudentFormData = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  secondaryPhone: '',
  dateOfBirth: '',
  gender: '',
  nationality: '',
  passportNumber: '',
  passportExpiry: '',
}

// ─── StudentsModule Component ────────────────────────────────────────

export function StudentsModule() {
  const queryClient = useQueryClient()

  // Filter state
  const [statusFilter, setStatusFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const limit = 10

  // Dialog state
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [formData, setFormData] = useState<StudentFormData>(EMPTY_STUDENT_FORM)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  // ─── Queries ─────────────────────────────────────────────────

  const { data: studentsResponse, isLoading: studentsLoading } = useQuery({
    queryKey: ['students', statusFilter, searchQuery, page],
    queryFn: () => {
      const params: Record<string, string> = { page: String(page), limit: String(limit) }
      if (statusFilter !== 'All') params.status = statusFilter
      if (searchQuery) params.search = searchQuery
      return apiGet<{ data: StudentListItem[]; total: number; page: number; limit: number }>('/api/students', params)
    },
  })

  // ─── Mutations ─────────────────────────────────────────────────

  const createStudentMutation = useMutation({
    mutationFn: (data: StudentFormData) => apiPost('/api/students', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      setShowAddDialog(false)
      setFormData(EMPTY_STUDENT_FORM)
      setFormErrors({})
      toast.success('Student created successfully!')
    },
    onError: (error: Error) => {
      const msg = error.message || 'Failed to create student.'
      if (msg.includes('already exists') || msg.includes('409')) {
        setFormErrors({ email: 'A student with this email already exists.' })
        toast.error('Duplicate student detected!')
      } else {
        toast.error('Failed to create student', { description: msg })
      }
    },
  })

  const deleteStudentMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/students/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      setSelectedStudentId(null)
      toast.success('Student deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error('Failed to delete student', { description: error.message })
    },
  })

  // ─── Handlers ────────────────────────────────────────────────

  const handleFormChange = useCallback((field: keyof StudentFormData, value: string) => {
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
    createStudentMutation.mutate(formData)
  }, [formData, createStudentMutation])

  const handleExportCSV = useCallback(() => {
    const students = studentsResponse?.data || []
    if (students.length === 0) {
      toast.info('No students to export')
      return
    }
    const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Nationality', 'Status', 'Applications', 'Created At']
    const rows = students.map(s => [
      s.firstName, s.lastName, s.email, s.phone, s.nationality || '',
      s.status, String(s._count.applications), new Date(s.createdAt).toLocaleDateString(),
    ])
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `students_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('CSV exported successfully!')
  }, [studentsResponse])

  const openStudentDetail = useCallback((id: string) => {
    setSelectedStudentId(id)
  }, [])

  const students = studentsResponse?.data || []
  const totalStudents = studentsResponse?.total || 0
  const totalPages = Math.ceil(totalStudents / limit)

  // ─── Render ──────────────────────────────────────────────────

  // If a student is selected, show detail view
  if (selectedStudentId) {
    return (
      <div className="space-y-6">
        <StudentDetail
          studentId={selectedStudentId}
          onClose={() => setSelectedStudentId(null)}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        description="Manage student profiles and enrollment status"
        icon={GraduationCap}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Students' }]}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">Export</span>
            </Button>
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => { setFormData(EMPTY_STUDENT_FORM); setFormErrors({}); setShowAddDialog(true) }}
            >
              <Plus className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">Add Student</span>
            </Button>
          </div>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-emerald-600">{totalStudents}</p>
            <p className="text-xs text-muted-foreground">Total Students</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-amber-600">
              {studentsResponse?.data.filter(s => s.status === 'Active').length || 0}
            </p>
            <p className="text-xs text-muted-foreground">Active</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-sky-600">
              {studentsResponse?.data.filter(s => s.status === 'Graduated').length || 0}
            </p>
            <p className="text-xs text-muted-foreground">Graduated</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-violet-600">
              {studentsResponse?.data.reduce((sum, s) => sum + s._count.applications, 0) || 0}
            </p>
            <p className="text-xs text-muted-foreground">Total Applications</p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, email or phone..."
          className="pl-9"
          value={searchQuery}
          onChange={(e) => { setSearchQuery(e.target.value); setPage(1) }}
        />
      </div>

      {/* Status filter tabs */}
      <Tabs value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
        <TabsList className="flex-wrap h-auto">
          {STUDENT_STATUSES.map(s => (
            <TabsTrigger key={s} value={s} className="text-xs">{s}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Students table */}
      <Card>
        <CardContent className="p-0">
          {studentsLoading ? (
            <div className="p-6">
              <TableSkeleton rows={5} cols={6} />
            </div>
          ) : students.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title="No students found"
              description={searchQuery ? 'Try a different search term' : 'Start by adding your first student'}
              actionLabel={!searchQuery ? 'Add Student' : undefined}
              onAction={!searchQuery ? () => setShowAddDialog(true) : undefined}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[250px]">Student</TableHead>
                    <TableHead className="hidden md:table-cell">Phone</TableHead>
                    <TableHead className="hidden sm:table-cell">Nationality</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden lg:table-cell">Applications</TableHead>
                    <TableHead className="w-[50px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((s) => (
                    <TableRow
                      key={s.id}
                      className="cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => openStudentDetail(s.id)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center flex-shrink-0">
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                              {s.firstName[0]}{s.lastName[0]}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{s.firstName} {s.lastName}</p>
                            <p className="text-xs text-muted-foreground truncate">{s.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <span className="text-sm">{s.phone}</span>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <span className="text-sm text-muted-foreground">{s.nationality || '—'}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs ${STATUS_STYLES[s.status] || ''}`}>
                          {s.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span className="text-sm font-medium">{s._count.applications}</span>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openStudentDetail(s.id) }}>
                              <ExternalLink className="h-4 w-4 mr-2" /> View Details
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-red-600"
                              onClick={(e) => { e.stopPropagation(); deleteStudentMutation.mutate(s.id) }}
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
                Showing {((page - 1) * limit) + 1}–{Math.min(page * limit, totalStudents)} of {totalStudents}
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

      {/* ─── Add Student Dialog ──────────────────────────────── */}
      <Dialog open={showAddDialog} onOpenChange={(open) => { if (!open) { setShowAddDialog(false); setFormErrors({}) } }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Student</DialogTitle>
            <DialogDescription>Enter the student information below. Fields marked * are required.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>First Name *</Label>
                <Input placeholder="John" value={formData.firstName} onChange={(e) => handleFormChange('firstName', e.target.value)} />
                {formErrors.firstName && <p className="text-xs text-red-500">{formErrors.firstName}</p>}
              </div>
              <div className="space-y-2">
                <Label>Last Name *</Label>
                <Input placeholder="Doe" value={formData.lastName} onChange={(e) => handleFormChange('lastName', e.target.value)} />
                {formErrors.lastName && <p className="text-xs text-red-500">{formErrors.lastName}</p>}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input type="email" placeholder="john@example.com" value={formData.email} onChange={(e) => handleFormChange('email', e.target.value)} />
              {formErrors.email && <p className="text-xs text-red-500">{formErrors.email}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Phone *</Label>
                <Input placeholder="+1 234 567 8900" value={formData.phone} onChange={(e) => handleFormChange('phone', e.target.value)} />
                {formErrors.phone && <p className="text-xs text-red-500">{formErrors.phone}</p>}
              </div>
              <div className="space-y-2">
                <Label>Secondary Phone</Label>
                <Input placeholder="+1 234 567 8901" value={formData.secondaryPhone} onChange={(e) => handleFormChange('secondaryPhone', e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date of Birth</Label>
                <Input type="date" value={formData.dateOfBirth} onChange={(e) => handleFormChange('dateOfBirth', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Gender</Label>
                <Select value={formData.gender} onValueChange={(v) => handleFormChange('gender', v)}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nationality</Label>
                <Input placeholder="Indian" value={formData.nationality} onChange={(e) => handleFormChange('nationality', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Passport Number</Label>
                <Input placeholder="P1234567" value={formData.passportNumber} onChange={(e) => handleFormChange('passportNumber', e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Passport Expiry</Label>
              <Input type="date" value={formData.passportExpiry} onChange={(e) => handleFormChange('passportExpiry', e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleSubmitAdd}
              disabled={createStudentMutation.isPending}
            >
              {createStudentMutation.isPending ? 'Creating...' : 'Create Student'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  UserCog, Plus, Pencil, Trash2, Search, Upload, Download,
  Users, Shield, X, Loader2,
} from 'lucide-react'
import { useState, useRef, useCallback } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/page-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

// ─── Types ───────────────────────────────────────────────────────────────────

interface CounselorItem {
  id: string
  email: string
  name: string
  role: string
  phone: string | null
  avatar: string | null
  branchId: string | null
  isActive: boolean
  lastLogin: string | null
  createdAt: string
  branch: { id: string; name: string } | null
  _count: { leads: number; assignedTasks: number }
}

interface BranchItem {
  id: string
  name: string
}

// ─── Constants ───────────────────────────────────────────────────────────────

const ROLES = ['Admin', 'Senior Counselor', 'Counselor', 'Finance', 'Viewer']

const roleColors: Record<string, string> = {
  Admin: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  'Senior Counselor': 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  Counselor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  Finance: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
  Viewer: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
}

const roleBadgeVariant: Record<string, string> = {
  Admin: 'border-red-300',
  'Senior Counselor': 'border-amber-300',
  Counselor: 'border-emerald-300',
  Finance: 'border-sky-300',
  Viewer: 'border-gray-300',
}

// ─── Component ───────────────────────────────────────────────────────────────

export function TeamModule() {
  const queryClient = useQueryClient()
  const currentUser = useAuthStore((s) => s.user)
  const isAdmin = currentUser?.role === 'Admin'

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedCounselor, setSelectedCounselor] = useState<CounselorItem | null>(null)
  const [counselorToDelete, setCounselorToDelete] = useState<string | null>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [importResult, setImportResult] = useState<{ total: number; success: number; failed: number } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const NONE_BRANCH = '__none__'

  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Counselor',
    phone: '',
    branchId: NONE_BRANCH,
  })
  const [editForm, setEditForm] = useState({
    role: '',
    phone: '',
    branchId: NONE_BRANCH,
    isActive: true,
  })

  // ─── Queries ─────────────────────────────────────────────────────────────

  const counselorsQuery = useQuery({
    queryKey: ['counselors-manage', search, roleFilter],
    queryFn: () =>
      apiGet<{ counselors: CounselorItem[]; total: number }>('/api/auth/counselors', {
        ...(search ? { search } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
      }),
  })

  const branchesQuery = useQuery({
    queryKey: ['branches-team'],
    queryFn: () => apiGet<{ data: BranchItem[] }>('/api/branches'),
  })

  // ─── Mutations ──────────────────────────────────────────────────────────

  const addMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost('/api/auth/register', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['counselors-manage'] })
      setAddDialogOpen(false)
      setAddForm({ name: '', email: '', password: '', role: 'Counselor', phone: '', branchId: NONE_BRANCH })
      toast.success('Counselor added successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to add counselor'),
  })

  const editMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiPut(`/api/auth/counselors/${id}`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['counselors-manage'] })
      setEditDialogOpen(false)
      setSelectedCounselor(null)
      toast.success('Counselor updated successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update counselor'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/auth/counselors/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['counselors-manage'] })
      setDeleteDialogOpen(false)
      setCounselorToDelete(null)
      toast.success('Counselor removed successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to remove counselor'),
  })

  // ─── Handlers ───────────────────────────────────────────────────────────

  const counselors = counselorsQuery.data?.counselors || []
  const branches = branchesQuery.data?.data || []

  const handleAdd = useCallback(() => {
    if (!addForm.name || !addForm.email || !addForm.password) {
      toast.error('Name, email, and password are required')
      return
    }
    addMutation.mutate({
      name: addForm.name,
      email: addForm.email,
      password: addForm.password,
      role: addForm.role,
      phone: addForm.phone || null,
      branchId: addForm.branchId === NONE_BRANCH ? null : addForm.branchId,
    })
  }, [addForm, addMutation])

  const handleEdit = useCallback(() => {
    if (!selectedCounselor) return
    editMutation.mutate({
      id: selectedCounselor.id,
      body: {
        role: editForm.role,
        phone: editForm.phone || null,
        branchId: editForm.branchId === NONE_BRANCH ? null : editForm.branchId,
        isActive: editForm.isActive,
      },
    })
  }, [selectedCounselor, editForm, editMutation])

  const openEditDialog = useCallback((c: CounselorItem) => {
    setSelectedCounselor(c)
    setEditForm({
      role: c.role,
      phone: c.phone || '',
      branchId: c.branchId || NONE_BRANCH,
      isActive: c.isActive,
    })
    setEditDialogOpen(true)
  }, [])

  const handleImportFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsImporting(true)
    setImportResult(null)

    const fd = new FormData()
    fd.append('file', file)

    fetch('/api/auth/counselors/import', {
      method: 'POST',
      body: fd,
    }).then(async (res) => {
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Import failed')
      return data.data as { total: number; success: number; failed: number }
    }).then((result) => {
      queryClient.invalidateQueries({ queryKey: ['counselors-manage'] })
      setImportResult(result)
      toast.success(`Imported ${result.success} counselors`)
      setIsImporting(false)
    }).catch((err: Error) => {
      toast.error('Import failed', { description: err.message })
      setIsImporting(false)
    })

    e.target.value = ''
  }, [queryClient])

  const handleDownloadTemplate = useCallback(() => {
    // Generate CSV template
    const headers = ['name', 'email', 'password', 'role', 'phone', 'branchId']
    const sampleRows = [
      ['Jane Smith', 'jane@example.com', 'pass1234', 'Counselor', '+91 98765 43210', ''],
      ['John Doe', 'john@example.com', 'pass1234', 'Senior Counselor', '+91 87654 32109', ''],
    ]
    const csv = [headers.join(','), ...sampleRows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'counselors_template.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Template downloaded')
  }, [])

  // ─── Stats ──────────────────────────────────────────────────────────────

  const totalCounselors = counselors.length
  const activeCount = counselors.filter(c => c.isActive).length
  const roleCounts = counselors.reduce<Record<string, number>>((acc, c) => {
    acc[c.role] = (acc[c.role] || 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Management"
        description="Add, edit, and manage counselors and staff"
        icon={UserCog}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Team' }]}
        actions={
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={handleImportFile}
            />
            {isAdmin && (
              <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
                <Download className="h-4 w-4 mr-1.5" />
                <span className="hidden sm:inline">Template</span>
              </Button>
            )}
            {isAdmin && (
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isImporting}>
                <Upload className="h-4 w-4 mr-1.5" />
                <span className="hidden sm:inline">{isImporting ? 'Importing...' : 'Import'}</span>
              </Button>
            )}
            {isAdmin && (
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => setAddDialogOpen(true)}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                <span className="hidden sm:inline">Add Member</span>
              </Button>
            )}
          </div>
        }
      />

      {/* Import result banner */}
      {importResult && (
        <Card className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30">
          <CardContent className="p-3 flex items-center justify-between">
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Import complete: <strong>{importResult.success}</strong> added, <strong>{importResult.failed}</strong> failed out of {importResult.total} total.
            </p>
            <Button variant="ghost" size="sm" onClick={() => setImportResult(null)}>
              <X className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{totalCounselors}</p>
            <p className="text-xs text-muted-foreground">Total Members</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">{activeCount}</p>
            <p className="text-xs text-muted-foreground">Active</p>
          </CardContent>
        </Card>
        {ROLES.slice(0, 2).map((role) => (
          <Card key={role} className="border-0 shadow-sm">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold">{roleCounts[role] || 0}</p>
              <p className="text-xs text-muted-foreground">{role}s</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters and table */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Counselors</CardTitle>
              <CardDescription>{totalCounselors} team member{totalCounselors !== 1 ? 's' : ''}</CardDescription>
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-none">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name or email..."
                  className="pl-9 h-9 w-full sm:w-56"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={roleFilter} onValueChange={(v) => setRoleFilter(v === 'all' ? '' : v)}>
                <SelectTrigger className="h-9 w-36">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {counselorsQuery.isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : counselors.length === 0 ? (
            <div className="py-12 text-center">
              <Users className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">No team members found</p>
              <p className="text-xs text-muted-foreground/70 mt-1">
                {search || roleFilter ? 'Try changing your filters' : 'Click "Add Member" to get started'}
              </p>
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="text-xs font-semibold">Member</TableHead>
                      <TableHead className="text-xs font-semibold hidden sm:table-cell">Email</TableHead>
                      <TableHead className="text-xs font-semibold">Role</TableHead>
                      <TableHead className="text-xs font-semibold hidden md:table-cell">Branch</TableHead>
                      <TableHead className="text-xs font-semibold hidden lg:table-cell">Leads</TableHead>
                      <TableHead className="text-xs font-semibold hidden lg:table-cell">Tasks</TableHead>
                      <TableHead className="text-xs font-semibold hidden xl:table-cell">Last Login</TableHead>
                      <TableHead className="text-xs font-semibold">Status</TableHead>
                      {isAdmin && <TableHead className="text-xs font-semibold text-right">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {counselors.map((c) => (
                      <TableRow key={c.id} className="hover:bg-muted/20 transition-colors">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-semibold text-xs shrink-0">
                              {c.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                            </div>
                            <div>
                              <p className="text-sm font-medium">{c.name}</p>
                              <p className="text-xs text-muted-foreground sm:hidden">{c.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground hidden sm:table-cell">
                          {c.email}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`text-xs font-medium ${roleColors[c.role] || ''} ${roleBadgeVariant[c.role] || ''}`}
                          >
                            {c.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground hidden md:table-cell">
                          {c.branch?.name || (
                            <span className="text-muted-foreground/60 italic">Unassigned</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm hidden lg:table-cell">
                          <span className="font-medium">{c._count?.leads || 0}</span>
                        </TableCell>
                        <TableCell className="text-sm hidden lg:table-cell">
                          <span className="font-medium">{c._count?.assignedTasks || 0}</span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground hidden xl:table-cell">
                          {c.lastLogin
                            ? format(new Date(c.lastLogin), 'MMM d, yyyy HH:mm')
                            : (
                              <span className="italic text-muted-foreground/60">Never</span>
                            )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={c.isActive ? 'default' : 'outline'}
                            className={`text-xs font-medium ${
                              c.isActive
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                            }`}
                          >
                            {c.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        {isAdmin && (
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => openEditDialog(c)}
                                disabled={c.id === currentUser?.id}
                                title={c.id === currentUser?.id ? 'Cannot edit yourself here' : 'Edit member'}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                                onClick={() => {
                                  setCounselorToDelete(c.id)
                                  setDeleteDialogOpen(true)
                                }}
                                disabled={c.id === currentUser?.id}
                                title={c.id === currentUser?.id ? 'Cannot remove yourself' : 'Remove member'}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ═══ Add Counselor Dialog ═══ */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center">
                <Plus className="h-4 w-4 text-emerald-600" />
              </div>
              Add Team Member
            </DialogTitle>
            <DialogDescription>Create a new counselor account</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Full Name <span className="text-red-500">*</span></Label>
              <Input
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                placeholder="e.g. Sarah Johnson"
              />
            </div>
            <div className="space-y-2">
              <Label>Email <span className="text-red-500">*</span></Label>
              <Input
                type="email"
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                placeholder="sarah@company.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Password <span className="text-red-500">*</span></Label>
              <Input
                type="password"
                value={addForm.password}
                onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                placeholder="Min. 6 characters"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Role</Label>
                <Select
                  value={addForm.role}
                  onValueChange={(v) => setAddForm({ ...addForm, role: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={addForm.phone}
                  onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Branch</Label>
              <Select
                value={addForm.branchId}
                onValueChange={(v) => setAddForm({ ...addForm, branchId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No branch</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleAdd}
              disabled={addMutation.isPending}
            >
              {addMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Adding...
                </>
              ) : (
                'Add Member'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Edit Counselor Dialog ═══ */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-sky-100 dark:bg-sky-950/50 flex items-center justify-center">
                <Pencil className="h-4 w-4 text-sky-600" />
              </div>
              Edit Team Member
            </DialogTitle>
            <DialogDescription>Update {selectedCounselor?.name}&apos;s details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="p-3 rounded-lg bg-muted/50 border">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-semibold text-sm">
                  {selectedCounselor?.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                </div>
                <div>
                  <p className="font-medium text-sm">{selectedCounselor?.name}</p>
                  <p className="text-xs text-muted-foreground">{selectedCounselor?.email}</p>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select
                value={editForm.role}
                onValueChange={(v) => setEditForm({ ...editForm, role: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                placeholder="+91 98765 43210"
              />
            </div>
            <div className="space-y-2">
              <Label>Branch</Label>
              <Select
                value={editForm.branchId}
                onValueChange={(v) => setEditForm({ ...editForm, branchId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No branch</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div>
                <Label className="text-sm font-medium">Active Status</Label>
                <p className="text-xs text-muted-foreground">Inactive users cannot log in</p>
              </div>
              <Switch
                checked={editForm.isActive}
                onCheckedChange={(checked) => setEditForm({ ...editForm, isActive: checked })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleEdit}
              disabled={editMutation.isPending}
            >
              {editMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Confirmation ═══ */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <div className="h-8 w-8 rounded-lg bg-red-100 dark:bg-red-950/50 flex items-center justify-center">
                <Trash2 className="h-4 w-4" />
              </div>
              Remove Team Member
            </DialogTitle>
            <DialogDescription className="pt-2">
              This will deactivate the counselor. They will no longer be able to log in or access the CRM.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => counselorToDelete && deleteMutation.mutate(counselorToDelete)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Removing...
                </>
              ) : (
                'Remove'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

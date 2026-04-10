'use client'

import { useState, useCallback, useSyncExternalStore } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  Settings, Users, Building, Shield, Bell, Palette,
  Plus, Pencil, Trash2, Eye, EyeOff, Search, Filter,
  Lock, User, Mail, Phone, Globe, ChevronDown, ChevronUp,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import { useTheme } from 'next-themes'
import { PageHeader } from '@/components/shared/page-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from '@/components/ui/collapsible'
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
  address: string | null
  city: string | null
  state: string | null
  country: string
  phone: string | null
  email: string | null
  isActive: boolean
  createdAt: string
  _count: { counselors: number; leads: number; students: number; events: number }
}

interface AuditLogItem {
  id: string
  userId: string
  userName: string | null
  action: string
  entityType: string
  entityId: string
  oldValue: string | null
  newValue: string | null
  ipAddress: string | null
  userAgent: string | null
  createdAt: string
  counselor: { id: string; name: string; email: string } | null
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

const ENTITY_TYPES = [
  'Lead', 'Student', 'Application', 'University', 'Course',
  'Event', 'Payment', 'Commission', 'Task', 'Counselor', 'Branch',
]

// ─── Helpers ─────────────────────────────────────────────────────────────────

const emptySubscribe = () => () => {}

function useHydrated() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
}

// ─── Component ───────────────────────────────────────────────────────────────

export function SettingsModule() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const isAdmin = user?.role === 'Admin'
  const isSenior = user?.role === 'Senior Counselor'
  const canManageTeam = isAdmin || isSenior

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your CRM configuration and preferences"
        icon={Settings}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Settings' }]}
      />

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="bg-white dark:bg-gray-900 border shadow-sm w-full sm:w-auto flex-wrap h-auto p-1">
          <TabsTrigger value="profile" className="gap-1.5 text-xs sm:text-sm">
            <Shield className="h-4 w-4" />
            <span className="hidden sm:inline">Profile</span>
          </TabsTrigger>
          {canManageTeam && (
            <TabsTrigger value="team" className="gap-1.5 text-xs sm:text-sm">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Team</span>
            </TabsTrigger>
          )}
          {isAdmin && (
            <TabsTrigger value="branches" className="gap-1.5 text-xs sm:text-sm">
              <Building className="h-4 w-4" />
              <span className="hidden sm:inline">Branches</span>
            </TabsTrigger>
          )}
          {canManageTeam && (
            <TabsTrigger value="audit" className="gap-1.5 text-xs sm:text-sm">
              <Shield className="h-4 w-4" />
              <span className="hidden sm:inline">Audit Log</span>
            </TabsTrigger>
          )}
          <TabsTrigger value="preferences" className="gap-1.5 text-xs sm:text-sm">
            <Bell className="h-4 w-4" />
            <span className="hidden sm:inline">Preferences</span>
          </TabsTrigger>
        </TabsList>

        {/* ═══ Profile Tab ═══ */}
        <TabsContent value="profile">
          <ProfileTab />
        </TabsContent>

        {/* ═══ Team Tab ═══ */}
        {canManageTeam && (
          <TabsContent value="team">
            <TeamTab />
          </TabsContent>
        )}

        {/* ═══ Branches Tab ═══ */}
        {isAdmin && (
          <TabsContent value="branches">
            <BranchesTab />
          </TabsContent>
        )}

        {/* ═══ Audit Log Tab ═══ */}
        {canManageTeam && (
          <TabsContent value="audit">
            <AuditLogTab />
          </TabsContent>
        )}

        {/* ═══ Preferences Tab ═══ */}
        <TabsContent value="preferences">
          <PreferencesTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ─── Profile Tab ─────────────────────────────────────────────────────────────

function ProfileTab() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const [isEditing, setIsEditing] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  })
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })

  const updateProfileMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiPut(`/api/auth/counselors/${user?.id}`, body),
    onSuccess: (data) => {
      if (data.counselor) {
        setUser({
          ...user!,
          name: (data.counselor as { name: string }).name,
          phone: (data.counselor as { phone: string | null }).phone,
        })
      }
      setIsEditing(false)
      toast.success('Profile updated successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update profile'),
  })

  const changePasswordMutation = useMutation({
    mutationFn: async (body: { currentPassword: string; newPassword: string }) => {
      const res = await fetch('/api/auth/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: body.currentPassword,
          password: body.newPassword,
        }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to change password')
      }
      return res.json()
    },
    onSuccess: () => {
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      toast.success('Password changed successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to change password'),
  })

  const handleSaveProfile = useCallback(() => {
    if (!user?.id) return
    updateProfileMutation.mutate({
      name: profileForm.name,
      phone: profileForm.phone,
    })
  }, [profileForm, user, updateProfileMutation])

  const handleChangePassword = useCallback(() => {
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('Passwords do not match')
      return
    }
    if (passwordForm.newPassword.length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }
    changePasswordMutation.mutate({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
    })
  }, [passwordForm, changePasswordMutation])

  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Profile Settings</CardTitle>
              <CardDescription>Update your personal information</CardDescription>
            </div>
            {!isEditing && (
              <Button size="sm" variant="outline" onClick={() => setIsEditing(true)}>
                <Pencil className="h-4 w-4 mr-1.5" />
                Edit
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-xl">
              {user?.name
                ?.split(' ')
                .map((n) => n[0])
                .join('') || '??'}
            </div>
            <div>
              <p className="font-semibold text-lg">{user?.name}</p>
              <div className="flex gap-2">
                <Badge variant="outline" className={roleColors[user?.role || ''] || ''}>
                  {user?.role}
                </Badge>
                {user?.branch && (
                  <Badge variant="secondary">{user.branch.name}</Badge>
                )}
              </div>
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Full Name</Label>
              {isEditing ? (
                <Input
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                />
              ) : (
                <p className="text-sm py-2 px-3 rounded-md border bg-muted/30">{user?.name || '-'}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <p className="text-sm py-2 px-3 rounded-md border bg-muted/30 flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                {user?.email || '-'}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              {isEditing ? (
                <Input
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  type="tel"
                />
              ) : (
                <p className="text-sm py-2 px-3 rounded-md border bg-muted/30 flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                  {user?.phone || 'Not set'}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <p className="text-sm py-2 px-3 rounded-md border bg-muted/30">{user?.role || '-'}</p>
            </div>
            <div className="space-y-2">
              <Label>Branch</Label>
              <p className="text-sm py-2 px-3 rounded-md border bg-muted/30 flex items-center gap-2">
                <Building className="h-3.5 w-3.5 text-muted-foreground" />
                {user?.branch?.name || 'Not assigned'}
              </p>
            </div>
          </div>
          {isEditing && (
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={handleSaveProfile}
                disabled={updateProfileMutation.isPending}
              >
                {updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Change Password</CardTitle>
          <CardDescription>Update your account password</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Current Password</Label>
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                }
                placeholder="Enter current password"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>New Password</Label>
              <Input
                type="password"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                }
                placeholder="Min. 6 characters"
              />
            </div>
            <div className="space-y-2">
              <Label>Confirm New Password</Label>
              <Input
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                }
                placeholder="Confirm new password"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleChangePassword}
              disabled={
                changePasswordMutation.isPending ||
                !passwordForm.currentPassword ||
                !passwordForm.newPassword
              }
            >
              {changePasswordMutation.isPending ? 'Changing...' : 'Change Password'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Team Tab ────────────────────────────────────────────────────────────────

function TeamTab() {
  const queryClient = useQueryClient()
  const currentUser = useAuthStore((s) => s.user)
  const isAdmin = currentUser?.role === 'Admin'

  const [search, setSearch] = useState('')
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [selectedCounselor, setSelectedCounselor] = useState<CounselorItem | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [counselorToDelete, setCounselorToDelete] = useState<string | null>(null)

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

  const counselorsQuery = useQuery({
    queryKey: ['counselors-team'],
    queryFn: () =>
      apiGet<{ counselors: CounselorItem[]; total: number }>('/api/auth/counselors', {
        ...(search ? { search } : {}),
      }),
  })

  const branchesQuery = useQuery({
    queryKey: ['branches-for-team'],
    queryFn: () => apiGet<{ data: BranchItem[] }>('/api/branches'),
  })

  const addMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost('/api/auth/register', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['counselors-team'] })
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
      queryClient.invalidateQueries({ queryKey: ['counselors-team'] })
      setEditDialogOpen(false)
      setSelectedCounselor(null)
      toast.success('Counselor updated successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update counselor'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/auth/counselors/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['counselors-team'] })
      setDeleteDialogOpen(false)
      setCounselorToDelete(null)
      toast.success('Counselor deleted/deactivated successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to delete counselor'),
  })

  const counselors = counselorsQuery.data?.counselors || []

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

  return (
    <div className="space-y-4">
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Team Members</CardTitle>
              <CardDescription>Manage counselors and their roles</CardDescription>
            </div>
            {isAdmin && (
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => setAddDialogOpen(true)}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Add Member
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search counselors..."
                className="pl-9 h-9 max-w-sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {counselorsQuery.isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : counselors.length === 0 ? (
            <div className="py-8 text-center">
              <Users className="h-10 w-10 mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No team members found</p>
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Name</TableHead>
                      <TableHead className="text-xs hidden sm:table-cell">Email</TableHead>
                      <TableHead className="text-xs">Role</TableHead>
                      <TableHead className="text-xs hidden md:table-cell">Branch</TableHead>
                      <TableHead className="text-xs hidden lg:table-cell">Last Login</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      {isAdmin && <TableHead className="text-xs text-right">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {counselors.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                              {c.name.split(' ').map((n) => n[0]).join('')}
                            </div>
                            <span className="text-sm font-medium">{c.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground hidden sm:table-cell">
                          {c.email}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`text-xs ${roleColors[c.role] || ''}`}>
                            {c.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground hidden md:table-cell">
                          {c.branch?.name || 'Unassigned'}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground hidden lg:table-cell">
                          {c.lastLogin
                            ? format(new Date(c.lastLogin), 'MMM d, yyyy HH:mm')
                            : 'Never'}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={c.isActive ? 'default' : 'outline'}
                            className={`text-xs ${
                              c.isActive
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-gray-100 text-gray-500'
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
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-500 hover:text-red-600"
                                onClick={() => {
                                  setCounselorToDelete(c.id)
                                  setDeleteDialogOpen(true)
                                }}
                                disabled={c.id === currentUser?.id}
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

      {/* Add Counselor Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Team Member</DialogTitle>
            <DialogDescription>Create a new counselor account</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Full Name *</Label>
              <Input
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                placeholder="John Doe"
              />
            </div>
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input
                type="email"
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                placeholder="john@company.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Password *</Label>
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
                  {branchesQuery.data?.data.map((b) => (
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
              {addMutation.isPending ? 'Adding...' : 'Add Member'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Counselor Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Team Member</DialogTitle>
            <DialogDescription>
              Update {selectedCounselor?.name}&apos;s details
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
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
                  {branchesQuery.data?.data.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label>Active Status</Label>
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
              {editMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove Team Member</DialogTitle>
            <DialogDescription>
              This will deactivate or delete the counselor. If they have related data, they will be
              deactivated instead.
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
              {deleteMutation.isPending ? 'Removing...' : 'Remove'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── Branches Tab ────────────────────────────────────────────────────────────

function BranchesTab() {
  const queryClient = useQueryClient()

  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedBranch, setSelectedBranch] = useState<BranchItem | null>(null)
  const [branchToDelete, setBranchToDelete] = useState<string | null>(null)

  const [addForm, setAddForm] = useState({
    name: '',
    address: '',
    city: '',
    state: '',
    country: 'India',
    phone: '',
    email: '',
  })
  const [editForm, setEditForm] = useState({
    name: '',
    address: '',
    city: '',
    state: '',
    country: 'India',
    phone: '',
    email: '',
    isActive: true,
  })

  const branchesQuery = useQuery({
    queryKey: ['branches-settings'],
    queryFn: () => apiGet<{ data: BranchItem[] }>('/api/branches'),
  })

  const addMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost('/api/branches', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branches-settings'] })
      setAddDialogOpen(false)
      setAddForm({ name: '', address: '', city: '', state: '', country: 'India', phone: '', email: '' })
      toast.success('Branch created successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to create branch'),
  })

  const editMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiPut(`/api/branches/${id}`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branches-settings'] })
      setEditDialogOpen(false)
      setSelectedBranch(null)
      toast.success('Branch updated successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update branch'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/branches/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branches-settings'] })
      setDeleteDialogOpen(false)
      setBranchToDelete(null)
      toast.success('Branch deleted successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to delete branch'),
  })

  const branches = branchesQuery.data?.data || []

  const handleAdd = useCallback(() => {
    if (!addForm.name) {
      toast.error('Branch name is required')
      return
    }
    addMutation.mutate({
      name: addForm.name,
      address: addForm.address || null,
      city: addForm.city || null,
      state: addForm.state || null,
      country: addForm.country,
      phone: addForm.phone || null,
      email: addForm.email || null,
    })
  }, [addForm, addMutation])

  const handleEdit = useCallback(() => {
    if (!selectedBranch) return
    editMutation.mutate({
      id: selectedBranch.id,
      body: {
        name: editForm.name,
        address: editForm.address || null,
        city: editForm.city || null,
        state: editForm.state || null,
        country: editForm.country,
        phone: editForm.phone || null,
        email: editForm.email || null,
        isActive: editForm.isActive,
      },
    })
  }, [selectedBranch, editForm, editMutation])

  const openEditDialog = useCallback((b: BranchItem) => {
    setSelectedBranch(b)
    setEditForm({
      name: b.name,
      address: b.address || '',
      city: b.city || '',
      state: b.state || '',
      country: b.country,
      phone: b.phone || '',
      email: b.email || '',
      isActive: b.isActive,
    })
    setEditDialogOpen(true)
  }, [])

  return (
    <div className="space-y-4">
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Branches</CardTitle>
              <CardDescription>Manage your office locations</CardDescription>
            </div>
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => setAddDialogOpen(true)}
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Add Branch
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {branchesQuery.isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-36 w-full rounded-xl" />
              ))}
            </div>
          ) : branches.length === 0 ? (
            <div className="py-8 text-center">
              <Building className="h-10 w-10 mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No branches found</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {branches.map((branch) => (
                <div
                  key={branch.id}
                  className={`p-4 rounded-xl border transition-shadow hover:shadow-sm ${
                    !branch.isActive ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center">
                        <Building className="h-5 w-5 text-emerald-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{branch.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {[branch.city, branch.state, branch.country].filter(Boolean).join(', ')}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => openEditDialog(branch)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-500 hover:text-red-600"
                        onClick={() => {
                          setBranchToDelete(branch.id)
                          setDeleteDialogOpen(true)
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  {branch.address && (
                    <p className="text-xs text-muted-foreground mb-2">{branch.address}</p>
                  )}
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    {branch.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3 w-3" />{branch.phone}
                      </span>
                    )}
                    {branch.email && (
                      <span className="flex items-center gap-1">
                        <Mail className="h-3 w-3" />{branch.email}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-3 mt-3 pt-3 border-t text-xs text-muted-foreground">
                    <span>{branch._count.counselors} counselors</span>
                    <span>{branch._count.leads} leads</span>
                    <span>{branch._count.students} students</span>
                    <span>{branch._count.events} events</span>
                  </div>
                  <div className="mt-2">
                    <Badge
                      variant={branch.isActive ? 'default' : 'outline'}
                      className={`text-xs ${
                        branch.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {branch.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Branch Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Branch</DialogTitle>
            <DialogDescription>Create a new branch office</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Branch Name *</Label>
              <Input
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                placeholder="Main Office"
              />
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Input
                value={addForm.address}
                onChange={(e) => setAddForm({ ...addForm, address: e.target.value })}
                placeholder="123 Main Street"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>City</Label>
                <Input
                  value={addForm.city}
                  onChange={(e) => setAddForm({ ...addForm, city: e.target.value })}
                  placeholder="Mumbai"
                />
              </div>
              <div className="space-y-2">
                <Label>State</Label>
                <Input
                  value={addForm.state}
                  onChange={(e) => setAddForm({ ...addForm, state: e.target.value })}
                  placeholder="Maharashtra"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Country</Label>
                <Input
                  value={addForm.country}
                  onChange={(e) => setAddForm({ ...addForm, country: e.target.value })}
                  placeholder="India"
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={addForm.phone}
                  onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                  placeholder="+91 22 1234 5678"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                placeholder="branch@company.com"
              />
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
              {addMutation.isPending ? 'Creating...' : 'Create Branch'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Branch Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Branch</DialogTitle>
            <DialogDescription>Update branch information</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Branch Name</Label>
              <Input
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Input
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>City</Label>
                <Input
                  value={editForm.city}
                  onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>State</Label>
                <Input
                  value={editForm.state}
                  onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Country</Label>
                <Input
                  value={editForm.country}
                  onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label>Active Status</Label>
                <p className="text-xs text-muted-foreground">Deactivate to prevent new assignments</p>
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
              {editMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Branch</DialogTitle>
            <DialogDescription>
              Are you sure? If the branch has related records, it will be deactivated instead of deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => branchToDelete && deleteMutation.mutate(branchToDelete)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── Audit Log Tab ───────────────────────────────────────────────────────────

function AuditLogTab() {
  const [entityTypeFilter, setEntityTypeFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [expandedRow, setExpandedRow] = useState<string | null>(null)

  const auditQuery = useQuery({
    queryKey: ['audit-logs', entityTypeFilter, page],
    queryFn: () =>
      apiGet<{ data: AuditLogItem[]; total: number; page: number; limit: number }>(
        '/api/audit-logs',
        {
          ...(entityTypeFilter !== 'all' ? { entityType: entityTypeFilter } : {}),
          page: String(page),
          limit: '20',
        }
      ),
  })

  const logs = auditQuery.data?.data || []
  const total = auditQuery.data?.total || 0

  const formatJson = (str: string | null): string => {
    if (!str) return 'N/A'
    try {
      return JSON.stringify(JSON.parse(str), null, 2)
    } catch {
      return str
    }
  }

  const actionColors: Record<string, string> = {
    CREATE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    UPDATE: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    DELETE: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  }

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Audit Log</CardTitle>
            <CardDescription>Track all changes across the system</CardDescription>
          </div>
          <div className="flex gap-2">
            <Select value={entityTypeFilter} onValueChange={(v) => { setEntityTypeFilter(v); setPage(1) }}>
              <SelectTrigger className="h-9 w-[160px]">
                <Filter className="h-3.5 w-3.5 mr-1" />
                <SelectValue placeholder="Entity Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Entity Types</SelectItem>
                {ENTITY_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {auditQuery.isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center">
            <Shield className="h-10 w-10 mx-auto text-muted-foreground/40 mb-2" />
            <p className="text-sm text-muted-foreground">No audit log entries found</p>
          </div>
        ) : (
          <>
            <div className="rounded-lg border overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Timestamp</TableHead>
                      <TableHead className="text-xs">User</TableHead>
                      <TableHead className="text-xs">Action</TableHead>
                      <TableHead className="text-xs hidden sm:table-cell">Entity</TableHead>
                      <TableHead className="text-xs hidden md:table-cell">Entity ID</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => (
                      <Collapsible
                        key={log.id}
                        open={expandedRow === log.id}
                        onOpenChange={(open) => setExpandedRow(open ? log.id : null)}
                      >
                        <CollapsibleTrigger asChild>
                          <TableRow className="cursor-pointer hover:bg-muted/50">
                            <TableCell className="text-xs text-muted-foreground">
                              {format(new Date(log.createdAt), 'MMM d, HH:mm:ss')}
                            </TableCell>
                            <TableCell>
                              <span className="text-sm">
                                {log.counselor?.name || log.userName || 'Unknown'}
                              </span>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={`text-xs ${actionColors[log.action] || ''}`}
                              >
                                {log.action}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              <Badge variant="secondary" className="text-xs">
                                {log.entityType}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground hidden md:table-cell font-mono">
                              {log.entityId.slice(0, 8)}...
                            </TableCell>
                            <TableCell className="w-8">
                              {expandedRow === log.id ? (
                                <ChevronUp className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              )}
                            </TableCell>
                          </TableRow>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <tr>
                            <td colSpan={6} className="bg-muted/30 px-4 py-3">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <p className="text-xs font-medium mb-1 text-muted-foreground">Old Value</p>
                                  <pre className="text-xs bg-background rounded-md p-2 max-h-40 overflow-auto border font-mono">
                                    {formatJson(log.oldValue)}
                                  </pre>
                                </div>
                                <div>
                                  <p className="text-xs font-medium mb-1 text-muted-foreground">New Value</p>
                                  <pre className="text-xs bg-background rounded-md p-2 max-h-40 overflow-auto border font-mono">
                                    {formatJson(log.newValue)}
                                  </pre>
                                </div>
                              </div>
                              {log.ipAddress && (
                                <p className="text-xs text-muted-foreground mt-2">
                                  IP: {log.ipAddress}
                                </p>
                              )}
                            </td>
                          </tr>
                        </CollapsibleContent>
                      </Collapsible>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {total > 20 && (
              <div className="flex justify-center gap-2 mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <span className="flex items-center text-sm text-muted-foreground px-3">
                  Page {page} of {Math.ceil(total / 20)}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= Math.ceil(total / 20)}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Preferences Tab ─────────────────────────────────────────────────────────

function PreferencesTab() {
  const { theme, setTheme } = useTheme()
  const user = useAuthStore((s) => s.user)
  const mounted = useHydrated()

  const [notifications, setNotifications] = useState({
    newLead: true,
    applicationUpdates: true,
    taskDeadlines: true,
    paymentReceived: false,
    systemUpdates: false,
    emailDigest: true,
  })

  const [perPage, setPerPage] = useState('10')
  const [defaultBranch, setDefaultBranch] = useState('')

  const branchesQuery = useQuery({
    queryKey: ['branches-prefs'],
    queryFn: () => apiGet<{ data: BranchItem[] }>('/api/branches'),
  })

  const handleToggleNotification = useCallback((key: keyof typeof notifications) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  return (
    <div className="space-y-6">
      {/* Dark Mode */}
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Appearance</CardTitle>
          <CardDescription>Customize the look and feel</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Palette className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Dark Mode</p>
                <p className="text-xs text-muted-foreground">
                  {mounted ? (theme === 'dark' ? 'Dark theme is active' : 'Light theme is active') : 'Loading...'}
                </p>
              </div>
            </div>
            <Switch
              checked={mounted ? theme === 'dark' : false}
              onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
            />
          </div>
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Notification Preferences</CardTitle>
          <CardDescription>Configure how you receive notifications</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {[
            {
              key: 'newLead' as const,
              label: 'New lead assigned',
              description: 'Get notified when a new lead is assigned to you',
            },
            {
              key: 'applicationUpdates' as const,
              label: 'Application updates',
              description: 'Get notified when application status changes',
            },
            {
              key: 'taskDeadlines' as const,
              label: 'Task deadlines',
              description: 'Get reminded before task due dates',
            },
            {
              key: 'paymentReceived' as const,
              label: 'Payment received',
              description: 'Get notified when commission payments arrive',
            },
            {
              key: 'systemUpdates' as const,
              label: 'System updates',
              description: 'Get notified about system maintenance and updates',
            },
            {
              key: 'emailDigest' as const,
              label: 'Email digest',
              description: 'Receive a daily email summary of activities',
            },
          ].map((item) => (
            <div key={item.key} className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.description}</p>
              </div>
              <Switch
                checked={notifications[item.key]}
                onCheckedChange={() => handleToggleNotification(item.key)}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Other Preferences */}
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">General Preferences</CardTitle>
          <CardDescription>Configure default behaviors</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Default Branch</Label>
            <Select value={defaultBranch} onValueChange={setDefaultBranch}>
              <SelectTrigger className="max-w-xs">
                <Building className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Select default branch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No default</SelectItem>
                {branchesQuery.data?.data.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Used when creating new records</p>
          </div>
          <Separator />
          <div className="space-y-2">
            <Label>Items Per Page</Label>
            <Select value={perPage} onValueChange={setPerPage}>
              <SelectTrigger className="max-w-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10 items</SelectItem>
                <SelectItem value="20">20 items</SelectItem>
                <SelectItem value="50">50 items</SelectItem>
                <SelectItem value="100">100 items</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Default number of items shown in tables</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

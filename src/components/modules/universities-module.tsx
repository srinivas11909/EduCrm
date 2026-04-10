'use client'

import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Building,
  Plus,
  Search,
  LayoutGrid,
  List,
  Globe,
  Trophy,
  Mail,
  Phone,
  ExternalLink,
  GraduationCap,
  DollarSign,
  Pencil,
  Trash2,
  BookOpen,
  Users,
  X,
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
import { Checkbox } from '@/components/ui/checkbox'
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
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs'
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api'

// ==================== Types ====================

interface University {
  id: string
  name: string
  country: string
  city?: string | null
  ranking?: number | null
  rankingSource?: string | null
  website?: string | null
  partnershipStatus: string
  contactPerson?: string | null
  contactEmail?: string | null
  contactPhone?: string | null
  applicationPortal?: string | null
  requirements?: string | null
  commissionType?: string | null
  commissionValue?: number | null
  commissionTerms?: string | null
  isActive: boolean
  notes?: string | null
  logo?: string | null
  createdAt: string
  _count?: { courses: number; applications: number; commissions: number }
}

interface UniversityDetail extends University {
  courses: Course[]
}

interface Course {
  id: string
  universityId: string
  name: string
  level?: string | null
  duration?: string | null
  intakeMonths?: string | null
  tuitionFeeLocal?: number | null
  tuitionFeeInternational?: number | null
  currency: string
  eligibility?: string | null
  description?: string | null
  scholarshipAvailable: boolean
  isActive: boolean
}

// ==================== Constants ====================

const POPULAR_COUNTRIES = [
  'United Kingdom',
  'Australia',
  'Canada',
  'USA',
  'Germany',
  'Singapore',
  'New Zealand',
  'Ireland',
]

const PARTNERSHIP_COLORS: Record<string, string> = {
  None: 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700',
  Tier1: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  Tier2: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  Tier3: 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  Partner: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
}

function formatCurrency(value?: number | null, currency: string = 'USD'): string {
  if (value == null) return '—'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)
}

// ==================== Component ====================

export function UniversitiesModule() {
  const queryClient = useQueryClient()
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [searchQuery, setSearchQuery] = useState('')
  const [filterCountry, setFilterCountry] = useState<string>('all')
  const [filterPartnership, setFilterPartnership] = useState<string>('all')
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [selectedUni, setSelectedUni] = useState<UniversityDetail | null>(null)
  const [showDetailSheet, setShowDetailSheet] = useState(false)
  const [showAddCourseDialog, setShowAddCourseDialog] = useState(false)

  // Fetch universities
  const { data: unisData, isLoading } = useQuery({
    queryKey: ['universities', searchQuery, filterCountry, filterPartnership],
    queryFn: () => {
      const params: Record<string, string> = { limit: '100' }
      if (filterCountry !== 'all') params.country = filterCountry
      if (filterPartnership !== 'all') params.partnershipStatus = filterPartnership
      if (searchQuery) params.search = searchQuery
      return apiGet<{ data: University[]; total: number }>('/api/universities', params)
    },
  })

  const universities = unisData?.data || []

  // Fetch detail
  const { data: uniDetail } = useQuery({
    queryKey: ['university-detail', selectedUni?.id],
    queryFn: () => apiGet<{ data: UniversityDetail }>(`/api/universities/${selectedUni!.id}`),
    enabled: !!selectedUni,
  })

  const detail = uniDetail?.data

  // Stats
  const stats = useMemo(() => {
    const partnerCount = universities.filter((u) => u.partnershipStatus !== 'None').length
    const countries = new Set(universities.map((u) => u.country)).size
    const avgRanking = universities.filter((u) => u.ranking).length > 0
      ? Math.round(universities.filter((u) => u.ranking).reduce((sum, u) => sum + (u.ranking || 0), 0) / universities.filter((u) => u.ranking).length)
      : 0
    return { total: universities.length, partners: partnerCount, countries, avgRanking }
  }, [universities])

  // Create university mutation
  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost<{ data: University }>('/api/universities', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['universities'] })
      setShowAddDialog(false)
      toast.success('University added successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to add university'),
  })

  // Create course mutation
  const createCourseMutation = useMutation({
    mutationFn: ({ universityId, body }: { universityId: string; body: Record<string, unknown> }) =>
      apiPost(`/api/universities/${universityId}/courses`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['university-detail', selectedUni?.id] })
      queryClient.invalidateQueries({ queryKey: ['universities'] })
      setShowAddCourseDialog(false)
      toast.success('Course added successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to add course'),
  })

  // Delete course mutation
  const deleteCourseMutation = useMutation({
    mutationFn: (courseId: string) => apiDelete(`/api/courses/${courseId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['university-detail', selectedUni?.id] })
      queryClient.invalidateQueries({ queryKey: ['universities'] })
      toast.success('Course deleted')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to delete course'),
  })

  // Delete university mutation
  const deleteUniMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/universities/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['universities'] })
      setShowDetailSheet(false)
      setSelectedUni(null)
      toast.success('University deleted')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to delete university'),
  })

  const handleOpenDetail = (uni: University) => {
    setSelectedUni(uni as UniversityDetail)
    setShowDetailSheet(true)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Universities"
        description="Browse and manage university partnerships"
        icon={Building}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Universities' }]}
        actions={
          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setShowAddDialog(true)}>
            <Plus className="h-4 w-4 mr-1.5" />
            <span className="hidden sm:inline">Add University</span>
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Universities', value: stats.total, color: 'text-emerald-600' },
          { label: 'Partner Universities', value: stats.partners, color: 'text-amber-600' },
          { label: 'Countries', value: stats.countries, color: 'text-teal-600' },
          { label: 'Avg. Ranking', value: stats.avgRanking ? `#${stats.avgRanking}` : '—', color: 'text-violet-600' },
        ].map((item) => (
          <Card key={item.label} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search & View Toggle */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search universities..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <div className="flex items-center border rounded-lg p-0.5">
          <Button variant={viewMode === 'grid' ? 'default' : 'ghost'} size="sm" className="h-7 px-2" onClick={() => setViewMode('grid')}>
            <LayoutGrid className="h-3.5 w-3.5" />
          </Button>
          <Button variant={viewMode === 'list' ? 'default' : 'ghost'} size="sm" className="h-7 px-2" onClick={() => setViewMode('list')}>
            <List className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Country filter chips */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={filterCountry === 'all' ? 'default' : 'outline'}
          size="sm"
          className="h-7 text-xs"
          onClick={() => setFilterCountry('all')}
        >
          All Countries
        </Button>
        {POPULAR_COUNTRIES.map((c) => {
          const count = universities.filter((u) => u.country === c).length
          return (
            <Button
              key={c}
              variant={filterCountry === c ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => setFilterCountry(filterCountry === c ? 'all' : c)}
              disabled={isLoading}
            >
              <Globe className="h-3 w-3 mr-1" />
              {c} {count > 0 && `(${count})`}
            </Button>
          )
        })}
        {(filterCountry !== 'all' || filterPartnership !== 'all') && (
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setFilterCountry('all'); setFilterPartnership('all') }}>
            <X className="h-3 w-3 mr-1" /> Clear
          </Button>
        )}
      </div>

      {/* Partnership filter */}
      <div className="flex flex-wrap gap-2">
        {['all', 'None', 'Tier1', 'Tier2', 'Tier3', 'Partner'].map((p) => (
          <Button
            key={p}
            variant={filterPartnership === p ? 'default' : 'outline'}
            size="sm"
            className="h-7 text-xs"
            onClick={() => setFilterPartnership(p)}
          >
            {p === 'all' ? 'All Partnerships' : p === 'None' ? 'Non-Partner' : p}
          </Button>
        ))}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4 space-y-3">
                <div className="h-10 w-10 bg-muted rounded-lg" />
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Grid View */}
      {!isLoading && viewMode === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {universities.length === 0 ? (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              No universities found. Try adjusting your filters.
            </div>
          ) : (
            universities.map((uni) => (
              <Card
                key={uni.id}
                className="cursor-pointer hover:shadow-md transition-all border hover:border-emerald-300 dark:hover:border-emerald-700 group"
                onClick={() => handleOpenDetail(uni)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-emerald-100 to-teal-100 dark:from-emerald-950 dark:to-teal-950 flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-bold text-lg shrink-0">
                      {uni.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <h3 className="text-sm font-semibold leading-tight truncate">{uni.name}</h3>
                        {uni.partnershipStatus !== 'None' && (
                          <Badge variant="outline" className={`text-[10px] shrink-0 ${PARTNERSHIP_COLORS[uni.partnershipStatus] || ''}`}>
                            {uni.partnershipStatus}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {[uni.city, uni.country].filter(Boolean).join(', ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 mt-3">
                    {uni.ranking && (
                      <div className="flex items-center gap-1">
                        <Trophy className="h-3.5 w-3.5 text-amber-500" />
                        <span className="text-xs font-semibold">#{uni.ranking}</span>
                      </div>
                    )}
                    {uni._count && (
                      <>
                        <div className="flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">{uni._count.courses}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">{uni._count.applications}</span>
                        </div>
                      </>
                    )}
                  </div>

                  {uni.commissionType && (
                    <div className="mt-3 pt-3 border-t">
                      <div className="flex items-center gap-1">
                        <DollarSign className="h-3 w-3 text-emerald-500" />
                        <span className="text-xs text-muted-foreground">
                          {uni.commissionType} {uni.commissionValue ? `(${uni.commissionValue}%)` : ''}
                        </span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* List View */}
      {!isLoading && viewMode === 'list' && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>University</TableHead>
                  <TableHead className="hidden sm:table-cell">Country</TableHead>
                  <TableHead>Ranking</TableHead>
                  <TableHead className="hidden md:table-cell">Partnership</TableHead>
                  <TableHead className="hidden lg:table-cell">Commission</TableHead>
                  <TableHead className="hidden md:table-cell">Courses</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {universities.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      No universities found.
                    </TableCell>
                  </TableRow>
                ) : (
                  universities.map((uni) => (
                    <TableRow key={uni.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleOpenDetail(uni)}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-emerald-100 to-teal-100 dark:from-emerald-950 dark:to-teal-950 flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-bold text-xs shrink-0">
                            {uni.name.charAt(0)}
                          </div>
                          <div>
                            <p className="text-sm font-medium">{uni.name}</p>
                            <p className="text-xs text-muted-foreground sm:hidden">{uni.country}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <div className="flex items-center gap-1">
                          <Globe className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm">{[uni.city, uni.country].filter(Boolean).join(', ')}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {uni.ranking ? (
                          <div className="flex items-center gap-1">
                            <Trophy className="h-3.5 w-3.5 text-amber-500" />
                            <span className="text-sm font-semibold">#{uni.ranking}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge variant="outline" className={`text-xs ${PARTNERSHIP_COLORS[uni.partnershipStatus] || ''}`}>
                          {uni.partnershipStatus}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span className="text-sm">
                          {uni.commissionType ? `${uni.commissionType}${uni.commissionValue ? ` ${uni.commissionValue}%` : ''}` : '—'}
                        </span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <span className="text-sm">{uni._count?.courses || 0}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="h-7">
                          View <ExternalLink className="h-3 w-3 ml-1" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* ==================== Add University Dialog ==================== */}
      <AddUniversityDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        onSubmit={(data) => createMutation.mutate(data)}
        isSubmitting={createMutation.isPending}
      />

      {/* ==================== University Detail Sheet ==================== */}
      <Sheet open={showDetailSheet} onOpenChange={(open) => { if (!open) { setShowDetailSheet(false); setSelectedUni(null) } }}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              {selectedUni?.name}
              {selectedUni?.partnershipStatus && selectedUni?.partnershipStatus !== 'None' && (
                <Badge variant="outline" className={`text-xs ${PARTNERSHIP_COLORS[selectedUni?.partnershipStatus] || ''}`}>
                  {selectedUni?.partnershipStatus}
                </Badge>
              )}
            </SheetTitle>
            <SheetDescription>
              {[selectedUni?.city, selectedUni?.country].filter(Boolean).join(', ')}
            </SheetDescription>
          </SheetHeader>

          {detail ? (
            <div className="mt-6 space-y-6">
              <Tabs defaultValue="profile">
                <TabsList className="w-full">
                  <TabsTrigger value="profile" className="flex-1">Profile</TabsTrigger>
                  <TabsTrigger value="courses" className="flex-1">Courses ({detail.courses.length})</TabsTrigger>
                  <TabsTrigger value="commission" className="flex-1">Commission</TabsTrigger>
                </TabsList>

                {/* Profile Tab */}
                <TabsContent value="profile" className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-4">
                    {detail.ranking && (
                      <div className="bg-muted/50 rounded-lg p-3">
                        <p className="text-xs text-muted-foreground">World Ranking</p>
                        <div className="flex items-center gap-1 mt-1">
                          <Trophy className="h-4 w-4 text-amber-500" />
                          <span className="text-lg font-bold">#{detail.ranking}</span>
                        </div>
                        {detail.rankingSource && <p className="text-[10px] text-muted-foreground">Source: {detail.rankingSource}</p>}
                      </div>
                    )}
                    {detail._count && (
                      <>
                        <div className="bg-muted/50 rounded-lg p-3">
                          <p className="text-xs text-muted-foreground">Applications</p>
                          <p className="text-lg font-bold text-emerald-600">{detail._count.applications}</p>
                        </div>
                        <div className="bg-muted/50 rounded-lg p-3">
                          <p className="text-xs text-muted-foreground">Courses</p>
                          <p className="text-lg font-bold text-sky-600">{detail._count.courses}</p>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Contact */}
                  {(detail.contactPerson || detail.contactEmail || detail.contactPhone) && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold">Contact Information</h4>
                      {detail.contactPerson && <p className="text-sm">{detail.contactPerson}</p>}
                      {detail.contactEmail && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Mail className="h-3.5 w-3.5" /> {detail.contactEmail}
                        </div>
                      )}
                      {detail.contactPhone && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Phone className="h-3.5 w-3.5" /> {detail.contactPhone}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Links */}
                  {(detail.website || detail.applicationPortal) && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold">Links</h4>
                      {detail.website && (
                        <a href={detail.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-emerald-600 hover:underline">
                          <ExternalLink className="h-3.5 w-3.5" /> Website
                        </a>
                      )}
                      {detail.applicationPortal && (
                        <a href={detail.applicationPortal} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-emerald-600 hover:underline">
                          <ExternalLink className="h-3.5 w-3.5" /> Application Portal
                        </a>
                      )}
                    </div>
                  )}

                  {/* Requirements */}
                  {detail.requirements && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold">Requirements</h4>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">{detail.requirements}</p>
                    </div>
                  )}

                  {/* Notes */}
                  {detail.notes && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold">Notes</h4>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">{detail.notes}</p>
                    </div>
                  )}

                  <Separator />
                  <Button
                    variant="destructive"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      if (confirm('Are you sure? This will delete the university if no applications exist.')) {
                        deleteUniMutation.mutate(detail.id)
                      }
                    }}
                    disabled={deleteUniMutation.isPending}
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete University
                  </Button>
                </TabsContent>

                {/* Courses Tab */}
                <TabsContent value="courses" className="space-y-4 mt-4">
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={() => setShowAddCourseDialog(true)}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add Course
                  </Button>

                  {detail.courses.length === 0 ? (
                    <div className="text-center py-8 text-sm text-muted-foreground border border-dashed rounded-lg">
                      No courses added yet.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {detail.courses.map((course) => (
                        <Card key={course.id}>
                          <CardContent className="p-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <h4 className="text-sm font-semibold">{course.name}</h4>
                                  {course.level && (
                                    <Badge variant="secondary" className="text-[10px]">{course.level}</Badge>
                                  )}
                                  {course.scholarshipAvailable && (
                                    <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">
                                      Scholarship
                                    </Badge>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-3 mt-1.5">
                                  {course.duration && (
                                    <span className="text-xs text-muted-foreground">Duration: {course.duration}</span>
                                  )}
                                  {course.intakeMonths && (
                                    <span className="text-xs text-muted-foreground">Intake: {course.intakeMonths}</span>
                                  )}
                                  {course.tuitionFeeInternational != null && (
                                    <span className="text-xs font-medium text-emerald-600">
                                      Intl: {formatCurrency(course.tuitionFeeInternational, course.currency)}
                                    </span>
                                  )}
                                  {course.tuitionFeeLocal != null && (
                                    <span className="text-xs text-muted-foreground">
                                      Local: {formatCurrency(course.tuitionFeeLocal, course.currency)}
                                    </span>
                                  )}
                                </div>
                                {course.eligibility && (
                                  <p className="text-xs text-muted-foreground mt-1">{course.eligibility}</p>
                                )}
                                {course.description && (
                                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{course.description}</p>
                                )}
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive hover:text-destructive shrink-0"
                                onClick={() => {
                                  if (confirm('Delete this course?')) {
                                    deleteCourseMutation.mutate(course.id)
                                  }
                                }}
                                disabled={deleteCourseMutation.isPending}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </TabsContent>

                {/* Commission Tab */}
                <TabsContent value="commission" className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-muted/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Commission Type</p>
                      <p className="text-sm font-semibold mt-1">{detail.commissionType || '—'}</p>
                    </div>
                    <div className="bg-muted/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Commission Value</p>
                      <p className="text-sm font-semibold mt-1">{detail.commissionValue ? `${detail.commissionValue}%` : '—'}</p>
                    </div>
                    {detail._count && (
                      <div className="bg-muted/50 rounded-lg p-3">
                        <p className="text-xs text-muted-foreground">Total Commissions</p>
                        <p className="text-sm font-semibold mt-1 text-emerald-600">{detail._count.commissions}</p>
                      </div>
                    )}
                  </div>
                  {detail.commissionTerms && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold">Commission Terms</h4>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">{detail.commissionTerms}</p>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          ) : (
            <div className="flex items-center justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* ==================== Add Course Dialog ==================== */}
      {selectedUni && (
        <AddCourseDialog
          open={showAddCourseDialog}
          onOpenChange={setShowAddCourseDialog}
          universityId={selectedUni.id}
          onSubmit={(body) => createCourseMutation.mutate({ universityId: selectedUni.id, body })}
          isSubmitting={createCourseMutation.isPending}
        />
      )}
    </div>
  )
}

// ==================== Add University Dialog ====================

function AddUniversityDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: Record<string, unknown>) => void
  isSubmitting: boolean
}) {
  const [form, setForm] = useState({
    name: '',
    country: '',
    city: '',
    ranking: '',
    rankingSource: '',
    website: '',
    partnershipStatus: 'None',
    contactPerson: '',
    contactEmail: '',
    contactPhone: '',
    applicationPortal: '',
    commissionType: '',
    commissionValue: '',
    commissionTerms: '',
    requirements: '',
    notes: '',
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name || !form.country) return
    onSubmit({
      name: form.name,
      country: form.country,
      city: form.city || null,
      ranking: form.ranking ? parseInt(form.ranking) : null,
      rankingSource: form.rankingSource || null,
      website: form.website || null,
      partnershipStatus: form.partnershipStatus,
      contactPerson: form.contactPerson || null,
      contactEmail: form.contactEmail || null,
      contactPhone: form.contactPhone || null,
      applicationPortal: form.applicationPortal || null,
      commissionType: form.commissionType || null,
      commissionValue: form.commissionValue ? parseFloat(form.commissionValue) : null,
      commissionTerms: form.commissionTerms || null,
      requirements: form.requirements || null,
      notes: form.notes || null,
    })
  }

  const inputClass = 'text-sm'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add University</DialogTitle>
          <DialogDescription>Add a new university to the database.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1 col-span-2">
              <Label className="text-xs">Name *</Label>
              <Input className={inputClass} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="University name" required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Country *</Label>
              <Input className={inputClass} value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))} placeholder="Country" required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">City</Label>
              <Input className={inputClass} value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} placeholder="City" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Ranking</Label>
              <Input className={inputClass} type="number" value={form.ranking} onChange={(e) => setForm((f) => ({ ...f, ranking: e.target.value }))} placeholder="e.g. 42" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Ranking Source</Label>
              <Input className={inputClass} value={form.rankingSource} onChange={(e) => setForm((f) => ({ ...f, rankingSource: e.target.value }))} placeholder="e.g. QS 2025" />
            </div>
            <div className="space-y-1 col-span-2">
              <Label className="text-xs">Website</Label>
              <Input className={inputClass} value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} placeholder="https://" />
            </div>
            <div className="space-y-1 col-span-2">
              <Label className="text-xs">Partnership Status</Label>
              <Select value={form.partnershipStatus} onValueChange={(v) => setForm((f) => ({ ...f, partnershipStatus: v }))}>
                <SelectTrigger className={inputClass}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['None', 'Tier1', 'Tier2', 'Tier3', 'Partner'].map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-3">
            <p className="text-xs font-semibold text-muted-foreground col-span-2">Contact Information</p>
            <div className="space-y-1">
              <Label className="text-xs">Contact Person</Label>
              <Input className={inputClass} value={form.contactPerson} onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Email</Label>
              <Input className={inputClass} type="email" value={form.contactEmail} onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Phone</Label>
              <Input className={inputClass} value={form.contactPhone} onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Application Portal</Label>
              <Input className={inputClass} value={form.applicationPortal} onChange={(e) => setForm((f) => ({ ...f, applicationPortal: e.target.value }))} />
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground">Commission</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Type</Label>
                <Select value={form.commissionType} onValueChange={(v) => setForm((f) => ({ ...f, commissionType: v }))}>
                  <SelectTrigger className={inputClass}><SelectValue placeholder="Select type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Percentage">Percentage</SelectItem>
                    <SelectItem value="Fixed">Fixed Amount</SelectItem>
                    <SelectItem value="Hybrid">Hybrid</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Value</Label>
                <Input className={inputClass} type="number" step="0.1" value={form.commissionValue} onChange={(e) => setForm((f) => ({ ...f, commissionValue: e.target.value }))} placeholder="e.g. 15" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Commission Terms</Label>
              <Textarea className={inputClass} value={form.commissionTerms} onChange={(e) => setForm((f) => ({ ...f, commissionTerms: e.target.value }))} placeholder="Terms and conditions..." rows={2} />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Requirements</Label>
            <Textarea className={inputClass} value={form.requirements} onChange={(e) => setForm((f) => ({ ...f, requirements: e.target.value }))} placeholder="Admission requirements..." rows={2} />
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Notes</Label>
            <Textarea className={inputClass} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Internal notes..." rows={2} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white" disabled={isSubmitting || !form.name || !form.country}>
              {isSubmitting ? 'Adding...' : 'Add University'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ==================== Add Course Dialog ====================

function AddCourseDialog({
  open,
  onOpenChange,
  universityId,
  onSubmit,
  isSubmitting,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  universityId: string
  onSubmit: (body: Record<string, unknown>) => void
  isSubmitting: boolean
}) {
  const [form, setForm] = useState({
    name: '',
    level: '',
    duration: '',
    intakeMonths: '',
    tuitionFeeLocal: '',
    tuitionFeeInternational: '',
    currency: 'USD',
    eligibility: '',
    description: '',
    scholarshipAvailable: false,
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name) return
    onSubmit({
      name: form.name,
      level: form.level || null,
      duration: form.duration || null,
      intakeMonths: form.intakeMonths || null,
      tuitionFeeLocal: form.tuitionFeeLocal ? parseFloat(form.tuitionFeeLocal) : null,
      tuitionFeeInternational: form.tuitionFeeInternational ? parseFloat(form.tuitionFeeInternational) : null,
      currency: form.currency,
      eligibility: form.eligibility || null,
      description: form.description || null,
      scholarshipAvailable: form.scholarshipAvailable,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Course</DialogTitle>
          <DialogDescription>Add a new course to this university.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs">Course Name *</Label>
            <Input className="text-sm" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. MSc Computer Science" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Level</Label>
              <Select value={form.level} onValueChange={(v) => setForm((f) => ({ ...f, level: v }))}>
                <SelectTrigger className="text-sm"><SelectValue placeholder="Select level" /></SelectTrigger>
                <SelectContent>
                  {['Undergraduate', 'Postgraduate', 'PhD', 'Foundation', 'Diploma', 'Certificate'].map((l) => (
                    <SelectItem key={l} value={l}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Duration</Label>
              <Input className="text-sm" value={form.duration} onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))} placeholder="e.g. 2 years" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Intake Months</Label>
              <Input className="text-sm" value={form.intakeMonths} onChange={(e) => setForm((f) => ({ ...f, intakeMonths: e.target.value }))} placeholder="e.g. Sep, Jan, May" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Currency</Label>
              <Select value={form.currency} onValueChange={(v) => setForm((f) => ({ ...f, currency: v }))}>
                <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['USD', 'GBP', 'EUR', 'AUD', 'CAD', 'SGD', 'NZD', 'INR'].map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Tuition Fee (Local)</Label>
              <Input className="text-sm" type="number" value={form.tuitionFeeLocal} onChange={(e) => setForm((f) => ({ ...f, tuitionFeeLocal: e.target.value }))} placeholder="e.g. 25000" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tuition Fee (International)</Label>
              <Input className="text-sm" type="number" value={form.tuitionFeeInternational} onChange={(e) => setForm((f) => ({ ...f, tuitionFeeInternational: e.target.value }))} placeholder="e.g. 45000" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Eligibility</Label>
            <Textarea className="text-sm" value={form.eligibility} onChange={(e) => setForm((f) => ({ ...f, eligibility: e.target.value }))} placeholder="Eligibility requirements..." rows={2} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Description</Label>
            <Textarea className="text-sm" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Course description..." rows={2} />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="scholarship"
              checked={form.scholarshipAvailable}
              onCheckedChange={(checked) => setForm((f) => ({ ...f, scholarshipAvailable: !!checked }))}
            />
            <Label htmlFor="scholarship" className="text-xs">Scholarship Available</Label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white" disabled={isSubmitting || !form.name}>
              {isSubmitting ? 'Adding...' : 'Add Course'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

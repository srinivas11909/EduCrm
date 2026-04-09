'use client'

import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  Calendar, Plus, MapPin, Clock, Users, Search, Filter,
  Video, Building2, UserPlus, CheckCircle2, XCircle,
  ExternalLink, Trash2, Eye, ChevronDown, ChevronUp,
  Mail, Phone, Link as LinkIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/page-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter, DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

// ─── Types ───────────────────────────────────────────────────────────────────

interface EventItem {
  id: string
  title: string
  description: string | null
  type: string
  startDate: string
  endDate: string | null
  location: string | null
  meetingLink: string | null
  branchId: string | null
  maxAttendees: number | null
  status: string
  createdBy: string | null
  createdAt: string
  updatedAt: string
  branch: { id: string; name: string } | null
  universities: { university: { id: string; name: string; country: string; logo: string | null } }[]
  _count: { registrations: number }
}

interface Registration {
  id: string
  eventId: string
  firstName: string
  lastName: string
  email: string
  phone: string
  leadSource: string | null
  attended: boolean
  notes: string | null
  leadId: string | null
  createdAt: string
  updatedAt: string
}

interface BranchItem {
  id: string
  name: string
  city: string | null
  country: string
  isActive: boolean
}

// ─── Constants ───────────────────────────────────────────────────────────────

const EVENT_TYPES = ['University Fair', 'Webinar', 'Open Day', 'Workshop'] as const
const EVENT_STATUSES = ['Upcoming', 'Ongoing', 'Completed', 'Cancelled'] as const

const statusConfig: Record<string, { label: string; className: string }> = {
  Upcoming: { label: 'Upcoming', className: 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border-blue-200' },
  Ongoing: { label: 'Ongoing', className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200' },
  Completed: { label: 'Completed', className: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300 border-gray-200' },
  Cancelled: { label: 'Cancelled', className: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300 border-red-200' },
}

const typeConfig: Record<string, { icon: typeof Video; color: string }> = {
  'University Fair': { icon: Building2, color: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300' },
  Webinar: { icon: Video, color: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300' },
  'Open Day': { icon: MapPin, color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  Workshop: { icon: Calendar, color: 'bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300' },
}

const leadSources = ['Website', 'Social Media', 'Referral', 'Walk-in', 'Event', 'Advertisement', 'Other']

// ─── Component ───────────────────────────────────────────────────────────────

export function EventsModule() {
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.role === 'Admin' || user?.role === 'Senior Counselor'

  // Filters
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  // Dialogs
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [detailEventId, setDetailEventId] = useState<string | null>(null)
  const [registerDialogOpen, setRegisterDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [eventToDelete, setEventToDelete] = useState<string | null>(null)
  const [expandedRegs, setExpandedRegs] = useState(false)

  // ─── Queries ─────────────────────────────────────────────────────────

  const eventsQuery = useQuery({
    queryKey: ['events', typeFilter, statusFilter, page],
    queryFn: () =>
      apiGet<{ data: EventItem[]; total: number }>('/api/events', {
        ...(typeFilter !== 'all' ? { type: typeFilter } : {}),
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        page: String(page),
        limit: '20',
      }),
  })

  const detailQuery = useQuery({
    queryKey: ['event-detail', detailEventId],
    queryFn: () =>
      apiGet<{ data: (EventItem & { registrations: Registration[] }) }>(`/api/events/${detailEventId}`),
    enabled: !!detailEventId,
  })

  const registrationsQuery = useQuery({
    queryKey: ['event-registrations', detailEventId],
    queryFn: () =>
      apiGet<{
        data: Registration[]
        stats: { total: number; attended: number; maxAttendees: number | null; spotsRemaining: number | null }
      }>(`/api/events/${detailEventId}/registrations`),
    enabled: !!detailEventId,
  })

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => apiGet<{ data: BranchItem[] }>('/api/branches'),
  })

  // ─── Mutations ───────────────────────────────────────────────────────

  const createEventMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost<{ data: EventItem }>('/api/events', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      setAddDialogOpen(false)
      toast.success('Event created successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to create event'),
  })

  const deleteEventMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/events/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      setDeleteDialogOpen(false)
      setEventToDelete(null)
      setDetailEventId(null)
      toast.success('Event deleted successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to delete event'),
  })

  const registerMutation = useMutation({
    mutationFn: ({ eventId, body }: { eventId: string; body: Record<string, unknown> }) =>
      apiPost(`/api/events/${eventId}/registrations`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-registrations'] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
      queryClient.invalidateQueries({ queryKey: ['event-detail'] })
      setRegisterDialogOpen(false)
      setRegForm({ firstName: '', lastName: '', email: '', phone: '', leadSource: 'Walk-in', notes: '' })
      toast.success('Registration successful!')
    },
    onError: (err: Error) => toast.error(err.message || 'Registration failed'),
  })

  const markAttendanceMutation = useMutation({
    mutationFn: ({ eventId, registrations }: { eventId: string; registrations: { id: string; attended: boolean }[] }) =>
      apiPut(`/api/events/${eventId}/mark-attendance`, { registrations }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-registrations'] })
      toast.success('Attendance updated successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update attendance'),
  })

  // ─── Registration form state ────────────────────────────────────────

  const [regForm, setRegForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    leadSource: 'Walk-in',
    notes: '',
  })

  // ─── Add event form state ───────────────────────────────────────────

  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    type: 'Webinar',
    startDate: '',
    endDate: '',
    location: '',
    meetingLink: '',
    branchId: '',
    maxAttendees: '',
    eventType: 'online',
  })

  const handleCreateEvent = useCallback(() => {
    if (!eventForm.title || !eventForm.type || !eventForm.startDate) {
      toast.error('Title, type, and start date are required')
      return
    }
    createEventMutation.mutate({
      title: eventForm.title,
      description: eventForm.description || null,
      type: eventForm.type,
      startDate: new Date(eventForm.startDate).toISOString(),
      endDate: eventForm.endDate ? new Date(eventForm.endDate).toISOString() : null,
      location: eventForm.eventType === 'in-person' ? eventForm.location : null,
      meetingLink: eventForm.eventType === 'online' ? eventForm.meetingLink : null,
      branchId: eventForm.branchId || null,
      maxAttendees: eventForm.maxAttendees ? parseInt(eventForm.maxAttendees) : null,
    })
  }, [eventForm, createEventMutation])

  const handleRegister = useCallback(() => {
    if (!regForm.firstName || !regForm.lastName || !regForm.email || !regForm.phone) {
      toast.error('All required fields must be filled')
      return
    }
    if (!detailEventId) return
    registerMutation.mutate({
      eventId: detailEventId,
      body: regForm,
    })
  }, [regForm, detailEventId, registerMutation])

  const handleToggleAttendance = useCallback(
    (reg: Registration, checked: boolean) => {
      if (!detailEventId) return
      markAttendanceMutation.mutate({
        eventId: detailEventId,
        registrations: [{ id: reg.id, attended: checked }],
      })
    },
    [detailEventId, markAttendanceMutation]
  )

  const handleMarkAllAttended = useCallback(() => {
    if (!detailEventId || !registrationsQuery.data) return
    const regs = registrationsQuery.data.data
    markAttendanceMutation.mutate({
      eventId: detailEventId,
      registrations: regs.map((r) => ({ id: r.id, attended: true })),
    })
  }, [detailEventId, registrationsQuery.data, markAttendanceMutation])

  // ─── Filtered events ────────────────────────────────────────────────

  const events = eventsQuery.data?.data || []
  const total = eventsQuery.data?.total || 0
  const filteredEvents = search
    ? events.filter(
        (e) =>
          e.title.toLowerCase().includes(search.toLowerCase()) ||
          e.description?.toLowerCase().includes(search.toLowerCase()) ||
          e.location?.toLowerCase().includes(search.toLowerCase())
      )
    : events

  // ─── Detail event ───────────────────────────────────────────────────

  const detailEvent = detailQuery.data?.data
  const registrations = registrationsQuery.data?.data || []
  const regStats = registrationsQuery.data?.stats

  // ─── Summary stats from events ──────────────────────────────────────

  const allEventsSummary = {
    total: total,
    upcoming: events.filter((e) => e.status === 'Upcoming').length,
    thisMonth: events.filter((e) => {
      const d = new Date(e.startDate)
      const now = new Date()
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    }).length,
    totalAttendees: events.reduce((sum, e) => sum + e._count.registrations, 0),
  }

  const formatDateTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr)
      return `${format(d, 'MMM d, yyyy')} • ${format(d, 'h:mm a')}`
    } catch {
      return dateStr
    }
  }

  const formatDate = (dateStr: string) => {
    try {
      return format(new Date(dateStr), 'MMM d, yyyy')
    } catch {
      return dateStr
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Events"
        description="Schedule and manage webinars, workshops, and fairs"
        icon={Calendar}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Events' }]}
        actions={
          <Button
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={() => setAddDialogOpen(true)}
          >
            <Plus className="h-4 w-4 mr-1.5" />
            <span className="hidden sm:inline">Create Event</span>
          </Button>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Events', count: allEventsSummary.total, color: 'text-emerald-600' },
          { label: 'Upcoming', count: allEventsSummary.upcoming, color: 'text-blue-600' },
          { label: 'This Month', count: allEventsSummary.thisMonth, color: 'text-amber-600' },
          { label: 'Total Registrations', count: allEventsSummary.totalAttendees, color: 'text-violet-600' },
        ].map((item) => (
          <Card key={item.label} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <p className={`text-2xl font-bold ${item.color}`}>{item.count}</p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search events..."
            className="pl-9 h-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setPage(1) }}>
            <SelectTrigger className="h-9 w-[140px]">
              <Filter className="h-3.5 w-3.5 mr-1" />
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {EVENT_TYPES.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
            <SelectTrigger className="h-9 w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {EVENT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Events Grid */}
      {eventsQuery.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="border-0 shadow-sm">
              <CardHeader className="pb-3">
                <Skeleton className="h-5 w-3/4" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-1/2" />
                <div className="flex gap-2">
                  <Skeleton className="h-8 flex-1" />
                  <Skeleton className="h-8 flex-1" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-12 text-center">
            <Calendar className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">No events found</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setAddDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> Create your first event
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredEvents.map((event) => {
              const typeConf = typeConfig[event.type] || typeConfig.Webinar
              const statusConf = statusConfig[event.status] || statusConfig.Upcoming
              const TypeIcon = typeConf.icon
              const isFull = event.maxAttendees && event._count.registrations >= event.maxAttendees

              return (
                <Card
                  key={event.id}
                  className="border-0 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => setDetailEventId(event.id)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base font-semibold line-clamp-2">{event.title}</CardTitle>
                      <div className="flex gap-1.5 shrink-0">
                        <Badge variant="outline" className={`text-xs ${typeConf.color}`}>
                          <TypeIcon className="h-3 w-3 mr-1" />
                          {event.type}
                        </Badge>
                        <Badge variant="outline" className={`text-xs ${statusConf.className}`}>
                          {event.status}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {event.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2">{event.description}</p>
                    )}
                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDateTime(event.startDate)}
                      </span>
                      {event.meetingLink ? (
                        <span className="flex items-center gap-1 text-sky-600">
                          <Video className="h-3.5 w-3.5" />
                          Online
                        </span>
                      ) : event.location ? (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {event.location}
                        </span>
                      ) : null}
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {event._count.registrations}
                        {event.maxAttendees ? `/${event.maxAttendees}` : ''} registered
                      </span>
                    </div>
                    {event.branch && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Building2 className="h-3 w-3" />
                        {event.branch.name}
                      </span>
                    )}
                    {event.universities?.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {event.universities.slice(0, 3).map((eu) => (
                          <Badge key={eu.university.id} variant="secondary" className="text-xs">
                            {eu.university.name}
                          </Badge>
                        ))}
                        {event.universities.length > 3 && (
                          <Badge variant="secondary" className="text-xs">
                            +{event.universities.length - 3} more
                          </Badge>
                        )}
                      </div>
                    )}
                    <div className="flex gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 text-xs h-8"
                        onClick={() => setDetailEventId(event.id)}
                      >
                        <Eye className="h-3.5 w-3.5 mr-1" />
                        Details
                      </Button>
                      {!isFull && event.status !== 'Completed' && event.status !== 'Cancelled' && (
                        <Button
                          size="sm"
                          className="flex-1 text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
                          onClick={() => {
                            setDetailEventId(event.id)
                            setTimeout(() => setRegisterDialogOpen(true), 100)
                          }}
                        >
                          <UserPlus className="h-3.5 w-3.5 mr-1" />
                          Register
                        </Button>
                      )}
                      {isFull && (
                        <Badge variant="secondary" className="flex-1 text-xs h-8 flex items-center justify-center">
                          <XCircle className="h-3.5 w-3.5 mr-1" /> Full
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* Pagination */}
          {total > 20 && (
            <div className="flex justify-center gap-2">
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

      {/* ═══════════ Add Event Dialog ═══════════ */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New Event</DialogTitle>
            <DialogDescription>Schedule a new event or webinar for your students.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Title *</Label>
              <Input
                placeholder="Event title"
                value={eventForm.title}
                onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                placeholder="Describe the event..."
                rows={3}
                value={eventForm.description}
                onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type *</Label>
                <Select
                  value={eventForm.type}
                  onValueChange={(v) => setEventForm({ ...eventForm, type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EVENT_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Event Format</Label>
                <Select
                  value={eventForm.eventType}
                  onValueChange={(v) => setEventForm({ ...eventForm, eventType: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="online">Online</SelectItem>
                    <SelectItem value="in-person">In-Person</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Date *</Label>
                <Input
                  type="datetime-local"
                  value={eventForm.startDate}
                  onChange={(e) => setEventForm({ ...eventForm, startDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input
                  type="datetime-local"
                  value={eventForm.endDate}
                  onChange={(e) => setEventForm({ ...eventForm, endDate: e.target.value })}
                />
              </div>
            </div>
            {eventForm.eventType === 'online' ? (
              <div className="space-y-2">
                <Label>Meeting Link</Label>
                <Input
                  placeholder="https://zoom.us/..."
                  value={eventForm.meetingLink}
                  onChange={(e) => setEventForm({ ...eventForm, meetingLink: e.target.value })}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Location</Label>
                <Input
                  placeholder="Event venue or address"
                  value={eventForm.location}
                  onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Branch (Optional)</Label>
                <Select
                  value={eventForm.branchId}
                  onValueChange={(v) => setEventForm({ ...eventForm, branchId: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select branch" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No branch</SelectItem>
                    {branchesQuery.data?.data.map((b) => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Max Attendees</Label>
                <Input
                  type="number"
                  placeholder="Unlimited"
                  value={eventForm.maxAttendees}
                  onChange={(e) => setEventForm({ ...eventForm, maxAttendees: e.target.value })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleCreateEvent}
              disabled={createEventMutation.isPending}
            >
              {createEventMutation.isPending ? 'Creating...' : 'Create Event'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══════════ Event Detail Dialog ═══════════ */}
      <Dialog
        open={!!detailEventId}
        onOpenChange={(open) => {
          if (!open) setDetailEventId(null)
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {detailQuery.isLoading ? (
            <div className="py-8 space-y-4">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : detailEvent ? (
            <>
              <DialogHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <DialogTitle className="text-xl">{detailEvent.title}</DialogTitle>
                    <div className="flex gap-2 flex-wrap">
                      <Badge variant="outline" className={typeConfig[detailEvent.type]?.color}>
                        {detailEvent.type}
                      </Badge>
                      <Badge variant="outline" className={statusConfig[detailEvent.status]?.className}>
                        {detailEvent.status}
                      </Badge>
                      {detailEvent.branch && (
                        <Badge variant="secondary">
                          <Building2 className="h-3 w-3 mr-1" />
                          {detailEvent.branch.name}
                        </Badge>
                      )}
                    </div>
                  </div>
                  {isAdmin && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="shrink-0">
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="text-red-600"
                          onClick={() => {
                            setEventToDelete(detailEvent.id)
                            setDeleteDialogOpen(true)
                          }}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete Event
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </DialogHeader>

              <div className="space-y-4">
                {detailEvent.description && (
                  <p className="text-sm text-muted-foreground">{detailEvent.description}</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Start</p>
                      <p className="font-medium">{formatDateTime(detailEvent.startDate)}</p>
                    </div>
                  </div>
                  {detailEvent.endDate && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">End</p>
                        <p className="font-medium">{formatDateTime(detailEvent.endDate)}</p>
                      </div>
                    </div>
                  )}
                  {detailEvent.meetingLink && (
                    <div className="flex items-center gap-2">
                      <LinkIcon className="h-4 w-4 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Meeting Link</p>
                        <a
                          href={detailEvent.meetingLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-sky-600 hover:underline flex items-center gap-1 truncate"
                        >
                          {detailEvent.meetingLink}
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </div>
                    </div>
                  )}
                  {detailEvent.location && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Location</p>
                        <p className="font-medium">{detailEvent.location}</p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Registrations</p>
                      <p className="font-medium">
                        {regStats?.total ?? detailEvent._count.registrations}
                        {detailEvent.maxAttendees ? ` / ${detailEvent.maxAttendees}` : ''}
                        {regStats?.spotsRemaining !== null && regStats.spotsRemaining !== undefined && (
                          <span className="text-xs text-muted-foreground ml-1">
                            ({regStats.spotsRemaining} spots left)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Registration progress */}
                {detailEvent.maxAttendees && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Capacity</span>
                      <span>
                        {regStats?.total ?? detailEvent._count.registrations} / {detailEvent.maxAttendees}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            ((regStats?.total ?? detailEvent._count.registrations) / detailEvent.maxAttendees) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {detailEvent.universities?.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Participating Universities</p>
                    <div className="flex flex-wrap gap-1">
                      {detailEvent.universities.map((eu) => (
                        <Badge key={eu.university.id} variant="secondary" className="text-xs">
                          {eu.university.name} ({eu.university.country})
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <Separator />

                {/* Registration Table */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold">Registrations</p>
                      <p className="text-xs text-muted-foreground">
                        {regStats?.attended ?? 0} / {regStats?.total ?? 0} attended
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {isAdmin && registrations.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs"
                          onClick={handleMarkAllAttended}
                          disabled={markAttendanceMutation.isPending}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                          Mark All Attended
                        </Button>
                      )}
                      {detailEvent.status !== 'Completed' && detailEvent.status !== 'Cancelled' && (
                        <Button
                          size="sm"
                          className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                          onClick={() => setRegisterDialogOpen(true)}
                        >
                          <UserPlus className="h-3.5 w-3.5 mr-1" />
                          Register
                        </Button>
                      )}
                    </div>
                  </div>

                  {registrationsQuery.isLoading ? (
                    <div className="space-y-2">
                      {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-10 w-full" />
                      ))}
                    </div>
                  ) : registrations.length === 0 ? (
                    <div className="py-8 text-center">
                      <Users className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                      <p className="text-sm text-muted-foreground">No registrations yet</p>
                    </div>
                  ) : (
                    <div className="rounded-lg border overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            {isAdmin && (
                              <TableHead className="w-10">✓</TableHead>
                            )}
                            <TableHead className="text-xs">Name</TableHead>
                            <TableHead className="text-xs hidden sm:table-cell">Email</TableHead>
                            <TableHead className="text-xs hidden md:table-cell">Phone</TableHead>
                            <TableHead className="text-xs hidden lg:table-cell">Source</TableHead>
                            <TableHead className="text-xs">Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(expandedRegs ? registrations : registrations.slice(0, 5)).map((reg) => (
                            <TableRow key={reg.id}>
                              {isAdmin && (
                                <TableCell>
                                  <Checkbox
                                    checked={reg.attended}
                                    onCheckedChange={(checked) =>
                                      handleToggleAttendance(reg, !!checked)
                                    }
                                    disabled={markAttendanceMutation.isPending}
                                  />
                                </TableCell>
                              )}
                              <TableCell className="text-sm font-medium">
                                {reg.firstName} {reg.lastName}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground hidden sm:table-cell">
                                {reg.email}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground hidden md:table-cell">
                                {reg.phone}
                              </TableCell>
                              <TableCell className="hidden lg:table-cell">
                                {reg.leadSource && (
                                  <Badge variant="secondary" className="text-xs">{reg.leadSource}</Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className={`text-xs ${
                                    reg.attended
                                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                      : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                                  }`}
                                >
                                  {reg.attended ? (
                                    <>
                                      <CheckCircle2 className="h-3 w-3 mr-1" />
                                      Attended
                                    </>
                                  ) : (
                                    'Pending'
                                  )}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      {registrations.length > 5 && (
                        <Collapsible
                          open={expandedRegs}
                          onOpenChange={setExpandedRegs}
                        >
                          <CollapsibleTrigger className="flex items-center justify-center gap-1 w-full py-2 text-xs text-muted-foreground hover:text-foreground transition-colors">
                            {expandedRegs ? (
                              <>
                                <ChevronUp className="h-3 w-3" />
                                Show less
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3 w-3" />
                                Show all {registrations.length} registrations
                              </>
                            )}
                          </CollapsibleTrigger>
                          <CollapsibleContent />
                        </Collapsible>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* ═══════════ Registration Form Dialog ═══════════ */}
      <Dialog open={registerDialogOpen} onOpenChange={setRegisterDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Register for Event</DialogTitle>
            <DialogDescription>
              {detailEvent ? `Register a new attendee for "${detailEvent.title}"` : 'Register a new attendee'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>First Name *</Label>
                <Input
                  placeholder="John"
                  value={regForm.firstName}
                  onChange={(e) => setRegForm({ ...regForm, firstName: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Last Name *</Label>
                <Input
                  placeholder="Doe"
                  value={regForm.lastName}
                  onChange={(e) => setRegForm({ ...regForm, lastName: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input
                type="email"
                placeholder="john@example.com"
                value={regForm.email}
                onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Phone *</Label>
              <Input
                type="tel"
                placeholder="+91 98765 43210"
                value={regForm.phone}
                onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Lead Source</Label>
              <Select
                value={regForm.leadSource}
                onValueChange={(v) => setRegForm({ ...regForm, leadSource: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {leadSources.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                placeholder="Any special requirements..."
                rows={2}
                value={regForm.notes}
                onChange={(e) => setRegForm({ ...regForm, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRegisterDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleRegister}
              disabled={registerMutation.isPending}
            >
              {registerMutation.isPending ? 'Registering...' : 'Register'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══════════ Delete Confirmation ═══════════ */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Event</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this event? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => eventToDelete && deleteEventMutation.mutate(eventToDelete)}
              disabled={deleteEventMutation.isPending}
            >
              {deleteEventMutation.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

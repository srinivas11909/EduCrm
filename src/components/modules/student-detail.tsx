'use client'

import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  GraduationCap, Phone, Mail, Globe, MapPin, Calendar, FileText,
  CreditCard, MessageSquare, Clock, BookOpen, Award, Trash2, Plus,
  Save, X, AlertTriangle, ExternalLink, Upload,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api'
import { StatusBadge } from '@/components/shared/status-badge'
import { CardSkeleton, TableSkeleton } from '@/components/shared/loading-skeleton'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

// ─── Types ───────────────────────────────────────────────────────────

interface StudentBranch {
  id: string
  name: string
}

interface StudentLead {
  id: string
  source: string | null
}

interface AcademicHistory {
  id: string
  level: string
  institution: string
  board: string | null
  startDate: string | null
  endDate: string | null
  percentage: number | null
  cgpa: number | null
  backlogs: number
  degree: string | null
  major: string | null
  transcript: string | null
}

interface TestScore {
  id: string
  testType: string
  overallScore: number | null
  readingScore: number | null
  writingScore: number | null
  listeningScore: number | null
  speakingScore: number | null
  quantitativeScore: number | null
  verbalScore: number | null
  testDate: string | null
  expiryDate: string | null
  certificate: string | null
}

interface StudentApplication {
  id: string
  stage: string
  status: string
  university: { id: string; name: string; country: string | null; city: string | null }
  course: { id: string; name: string; level: string | null } | null
  appliedDate: string | null
  deadline: string | null
}

interface StudentDocument {
  id: string
  type: string
  name: string | null
  status: string
  version: number
  fileUrl: string | null
  reviewNotes: string | null
  createdAt: string
}

interface StudentCommunication {
  id: string
  type: string
  direction: string
  subject: string | null
  content: string
  createdAt: string
  counselor: { id: string; name: string }
}

interface StudentPayment {
  id: string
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
}

interface TimelineEntry {
  id: string
  type: string
  title: string
  description: string | null
  date: string
  metadata: Record<string, unknown>
}

interface Student {
  id: string
  leadId: string | null
  firstName: string
  lastName: string
  email: string
  phone: string
  secondaryPhone: string | null
  dateOfBirth: string | null
  gender: string | null
  nationality: string | null
  address: string | null
  city: string | null
  state: string | null
  country: string | null
  zipCode: string | null
  passportNumber: string | null
  passportExpiry: string | null
  emergencyName: string | null
  emergencyPhone: string | null
  emergencyRelation: string | null
  photo: string | null
  branchId: string | null
  preferredCountries: string | null
  preferredCourses: string | null
  budgetRange: string | null
  counselorId: string | null
  status: string
  createdAt: string
  updatedAt: string
  branch: StudentBranch | null
  lead: StudentLead | null
  academicHistory: AcademicHistory[]
  testScores: TestScore[]
  applications: StudentApplication[]
  documents: StudentDocument[]
  communications: StudentCommunication[]
  payments: StudentPayment[]
  _count: {
    applications: number
    documents: number
    communications: number
    payments: number
    tasks: number
  }
}

// ─── Status helpers ──────────────────────────────────────────────────

const APP_STAGE_STYLES: Record<string, string> = {
  'Shortlisting': 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600',
  'Preparing Documents': 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  'Submitted': 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  'Conditional Offer': 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  'Unconditional Offer': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Visa Applied': 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  'Visa Approved': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Enrolled': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Rejected': 'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
  'Withdrawn': 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700',
}

const TIMELINE_ICONS: Record<string, string> = {
  communication: '💬',
  document: '📄',
  application: '🎓',
  application_note: '📝',
  payment: '💰',
}

const TEST_TYPES = ['IELTS', 'TOEFL', 'GRE', 'GMAT', 'SAT', 'PTE', 'Duolingo', 'Other']
const DOC_TYPES = ['Passport', 'Transcript', 'Degree Certificate', 'Statement of Purpose', 'Letter of Recommendation', 'Resume/CV', 'IELTS Certificate', 'TOEFL Certificate', 'GRE Scorecard', 'GMAT Scorecard', 'Financial Documents', 'Bank Statement', 'Affidavit', 'Experience Letter', 'Other']
const ACADEMIC_LEVELS = ['High School', 'Intermediate', 'Bachelor\'s', 'Master\'s', 'Doctorate', 'Diploma', 'Other']

// ─── Academic Form ───────────────────────────────────────────────────

interface AcademicFormData {
  level: string
  institution: string
  board: string
  startDate: string
  endDate: string
  percentage: string
  cgpa: string
  backlogs: string
  degree: string
  major: string
}

const EMPTY_ACADEMIC_FORM: AcademicFormData = {
  level: '',
  institution: '',
  board: '',
  startDate: '',
  endDate: '',
  percentage: '',
  cgpa: '',
  backlogs: '0',
  degree: '',
  major: '',
}

// ─── Test Form ───────────────────────────────────────────────────────

interface TestFormData {
  testType: string
  overallScore: string
  readingScore: string
  writingScore: string
  listeningScore: string
  speakingScore: string
  quantitativeScore: string
  verbalScore: string
  testDate: string
  expiryDate: string
}

const EMPTY_TEST_FORM: TestFormData = {
  testType: '',
  overallScore: '',
  readingScore: '',
  writingScore: '',
  listeningScore: '',
  speakingScore: '',
  quantitativeScore: '',
  verbalScore: '',
  testDate: '',
  expiryDate: '',
}

// ─── StudentDetail Component ─────────────────────────────────────────

interface StudentDetailProps {
  studentId: string
  onClose: () => void
}

export function StudentDetail({ studentId, onClose }: StudentDetailProps) {
  const queryClient = useQueryClient()

  // Dialog states
  const [showAcademicDialog, setShowAcademicDialog] = useState(false)
  const [showTestDialog, setShowTestDialog] = useState(false)
  const [editingAcademic, setEditingAcademic] = useState<AcademicHistory | null>(null)
  const [editingTest, setEditingTest] = useState<TestScore | null>(null)
  const [academicForm, setAcademicForm] = useState<AcademicFormData>(EMPTY_ACADEMIC_FORM)
  const [testForm, setTestForm] = useState<TestFormData>(EMPTY_TEST_FORM)
  const [activeTab, setActiveTab] = useState('personal')

  // Edit personal info state
  const [isEditingPersonal, setIsEditingPersonal] = useState(false)
  const [personalForm, setPersonalForm] = useState<Record<string, string>>({})

  // ─── Queries ───────────────────────────────────────────────────

  const { data: student, isLoading: studentLoading } = useQuery({
    queryKey: ['student', studentId],
    queryFn: () => apiGet<{ data: Student }>(`/api/students/${studentId}`).then(r => r.data),
    enabled: !!studentId,
  })

  const { data: timelineData, isLoading: timelineLoading } = useQuery({
    queryKey: ['student', studentId, 'timeline'],
    queryFn: () => apiGet<{ data: TimelineEntry[] }>(`/api/students/${studentId}/timeline`).then(r => r.data),
    enabled: !!studentId && activeTab === 'timeline',
  })

  // ─── Mutations ─────────────────────────────────────────────────

  const updateStudentMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => apiPut(`/api/students/${studentId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] })
      queryClient.invalidateQueries({ queryKey: ['students'] })
      setIsEditingPersonal(false)
      toast.success('Student updated successfully!')
    },
    onError: (error: Error) => toast.error('Update failed', { description: error.message }),
  })

  const addAcademicMutation = useMutation({
    mutationFn: (data: AcademicFormData) => apiPost(`/api/students/${studentId}/academics`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] })
      setShowAcademicDialog(false)
      setAcademicForm(EMPTY_ACADEMIC_FORM)
      toast.success('Academic record added!')
    },
    onError: (error: Error) => toast.error('Failed to add record', { description: error.message }),
  })

  const updateAcademicMutation = useMutation({
    mutationFn: ({ acid, data }: { acid: string; data: AcademicFormData }) =>
      apiPut(`/api/students/${studentId}/academics/${acid}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] })
      setShowAcademicDialog(false)
      setEditingAcademic(null)
      setAcademicForm(EMPTY_ACADEMIC_FORM)
      toast.success('Academic record updated!')
    },
    onError: (error: Error) => toast.error('Update failed', { description: error.message }),
  })

  const deleteAcademicMutation = useMutation({
    mutationFn: (acid: string) => apiDelete(`/api/students/${studentId}/academics/${acid}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] })
      toast.success('Academic record deleted!')
    },
    onError: (error: Error) => toast.error('Delete failed', { description: error.message }),
  })

  const addTestMutation = useMutation({
    mutationFn: (data: TestFormData) => apiPost(`/api/students/${studentId}/tests`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] })
      setShowTestDialog(false)
      setTestForm(EMPTY_TEST_FORM)
      toast.success('Test score added!')
    },
    onError: (error: Error) => toast.error('Failed to add test score', { description: error.message }),
  })

  const updateTestMutation = useMutation({
    mutationFn: ({ tid, data }: { tid: string; data: TestFormData }) =>
      apiPut(`/api/students/${studentId}/tests/${tid}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] })
      setShowTestDialog(false)
      setEditingTest(null)
      setTestForm(EMPTY_TEST_FORM)
      toast.success('Test score updated!')
    },
    onError: (error: Error) => toast.error('Update failed', { description: error.message }),
  })

  const deleteTestMutation = useMutation({
    mutationFn: (tid: string) => apiDelete(`/api/students/${studentId}/tests/${tid}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] })
      toast.success('Test score deleted!')
    },
    onError: (error: Error) => toast.error('Delete failed', { description: error.message }),
  })

  // ─── Handlers ──────────────────────────────────────────────────

  const handlePersonalSave = useCallback(() => {
    const updateData: Record<string, unknown> = { ...personalForm }
    if (!updateData.dateOfBirth) updateData.dateOfBirth = null
    if (!updateData.passportExpiry) updateData.passportExpiry = null
    updateStudentMutation.mutate(updateData)
  }, [personalForm, updateStudentMutation])

  const startEditPersonal = useCallback(() => {
    if (!student) return
    setPersonalForm({
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
      phone: student.phone,
      secondaryPhone: student.secondaryPhone || '',
      dateOfBirth: student.dateOfBirth ? student.dateOfBirth.split('T')[0] : '',
      gender: student.gender || '',
      nationality: student.nationality || '',
      address: student.address || '',
      city: student.city || '',
      state: student.state || '',
      country: student.country || '',
      zipCode: student.zipCode || '',
      passportNumber: student.passportNumber || '',
      passportExpiry: student.passportExpiry ? student.passportExpiry.split('T')[0] : '',
      emergencyName: student.emergencyName || '',
      emergencyPhone: student.emergencyPhone || '',
      emergencyRelation: student.emergencyRelation || '',
      preferredCountries: student.preferredCountries || '',
      preferredCourses: student.preferredCourses || '',
      budgetRange: student.budgetRange || '',
      status: student.status,
    })
    setIsEditingPersonal(true)
  }, [student])

  const openEditAcademic = useCallback((rec: AcademicHistory) => {
    setEditingAcademic(rec)
    setAcademicForm({
      level: rec.level,
      institution: rec.institution,
      board: rec.board || '',
      startDate: rec.startDate ? rec.startDate.split('T')[0] : '',
      endDate: rec.endDate ? rec.endDate.split('T')[0] : '',
      percentage: rec.percentage !== null ? String(rec.percentage) : '',
      cgpa: rec.cgpa !== null ? String(rec.cgpa) : '',
      backlogs: String(rec.backlogs),
      degree: rec.degree || '',
      major: rec.major || '',
    })
    setShowAcademicDialog(true)
  }, [])

  const openAddAcademic = useCallback(() => {
    setEditingAcademic(null)
    setAcademicForm(EMPTY_ACADEMIC_FORM)
    setShowAcademicDialog(true)
  }, [])

  const handleAcademicSave = useCallback(() => {
    if (!academicForm.level || !academicForm.institution) {
      toast.error('Level and institution are required')
      return
    }
    if (editingAcademic) {
      updateAcademicMutation.mutate({ acid: editingAcademic.id, data: academicForm })
    } else {
      addAcademicMutation.mutate(academicForm)
    }
  }, [academicForm, editingAcademic, addAcademicMutation, updateAcademicMutation])

  const openEditTest = useCallback((rec: TestScore) => {
    setEditingTest(rec)
    setTestForm({
      testType: rec.testType,
      overallScore: rec.overallScore !== null ? String(rec.overallScore) : '',
      readingScore: rec.readingScore !== null ? String(rec.readingScore) : '',
      writingScore: rec.writingScore !== null ? String(rec.writingScore) : '',
      listeningScore: rec.listeningScore !== null ? String(rec.listeningScore) : '',
      speakingScore: rec.speakingScore !== null ? String(rec.speakingScore) : '',
      quantitativeScore: rec.quantitativeScore !== null ? String(rec.quantitativeScore) : '',
      verbalScore: rec.verbalScore !== null ? String(rec.verbalScore) : '',
      testDate: rec.testDate ? rec.testDate.split('T')[0] : '',
      expiryDate: rec.expiryDate ? rec.expiryDate.split('T')[0] : '',
    })
    setShowTestDialog(true)
  }, [])

  const openAddTest = useCallback(() => {
    setEditingTest(null)
    setTestForm(EMPTY_TEST_FORM)
    setShowTestDialog(true)
  }, [])

  const handleTestSave = useCallback(() => {
    if (!testForm.testType) {
      toast.error('Test type is required')
      return
    }
    if (editingTest) {
      updateTestMutation.mutate({ tid: editingTest.id, data: testForm })
    } else {
      addTestMutation.mutate(testForm)
    }
  }, [testForm, editingTest, addTestMutation, updateTestMutation])

  const timeline = timelineData || []

  // ─── Render ────────────────────────────────────────────────────

  if (studentLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-muted animate-pulse" />
          <div className="space-y-2 flex-1">
            <div className="h-6 w-48 bg-muted rounded animate-pulse" />
            <div className="h-4 w-64 bg-muted rounded animate-pulse" />
          </div>
        </div>
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    )
  }

  if (!student) return null

  const formatDate = (d: string | null) => d ? new Date(d).toLocaleDateString() : '—'

  return (
    <div className="space-y-6">
      {/* Student Header */}
      <div className="flex items-center gap-4">
        <div className="h-16 w-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center flex-shrink-0">
          <span className="text-xl font-bold text-emerald-700 dark:text-emerald-300">
            {student.firstName[0]}{student.lastName[0]}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold">{student.firstName} {student.lastName}</h2>
          <p className="text-sm text-muted-foreground">{student.email}</p>
          <div className="flex items-center gap-2 mt-1">
            <StatusBadge status={student.status} />
            {student.nationality && (
              <Badge variant="outline" className="text-xs">{student.nationality}</Badge>
            )}
            {student.passportNumber && (
              <Badge variant="outline" className="text-xs">Passport: {student.passportNumber}</Badge>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={startEditPersonal}>
            <Save className="h-4 w-4 mr-1.5" /> Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">{student._count.applications}</p>
            <p className="text-xs text-muted-foreground">Applications</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-sky-600">{student._count.documents}</p>
            <p className="text-xs text-muted-foreground">Documents</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-amber-600">{student._count.communications}</p>
            <p className="text-xs text-muted-foreground">Communications</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-violet-600">{student._count.payments}</p>
            <p className="text-xs text-muted-foreground">Payments</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="personal"><GraduationCap className="h-4 w-4 mr-1.5" />Personal</TabsTrigger>
          <TabsTrigger value="academics"><BookOpen className="h-4 w-4 mr-1.5" />Academic</TabsTrigger>
          <TabsTrigger value="tests"><Award className="h-4 w-4 mr-1.5" />Tests</TabsTrigger>
          <TabsTrigger value="documents"><FileText className="h-4 w-4 mr-1.5" />Documents</TabsTrigger>
          <TabsTrigger value="applications"><ExternalLink className="h-4 w-4 mr-1.5" />Applications</TabsTrigger>
          <TabsTrigger value="timeline"><Clock className="h-4 w-4 mr-1.5" />Timeline</TabsTrigger>
          <TabsTrigger value="communications"><MessageSquare className="h-4 w-4 mr-1.5" />Comms</TabsTrigger>
          <TabsTrigger value="finance"><CreditCard className="h-4 w-4 mr-1.5" />Finance</TabsTrigger>
        </TabsList>

        {/* ─── Personal Info Tab ───────────────────────────────── */}
        <TabsContent value="personal" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Personal Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {isEditingPersonal ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>First Name</Label>
                    <Input value={personalForm.firstName} onChange={(e) => setPersonalForm(p => ({ ...p, firstName: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Last Name</Label>
                    <Input value={personalForm.lastName} onChange={(e) => setPersonalForm(p => ({ ...p, lastName: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input type="email" value={personalForm.email} onChange={(e) => setPersonalForm(p => ({ ...p, email: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input value={personalForm.phone} onChange={(e) => setPersonalForm(p => ({ ...p, phone: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Secondary Phone</Label>
                    <Input value={personalForm.secondaryPhone} onChange={(e) => setPersonalForm(p => ({ ...p, secondaryPhone: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Date of Birth</Label>
                    <Input type="date" value={personalForm.dateOfBirth} onChange={(e) => setPersonalForm(p => ({ ...p, dateOfBirth: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Gender</Label>
                    <Select value={personalForm.gender} onValueChange={(v) => setPersonalForm(p => ({ ...p, gender: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Nationality</Label>
                    <Input value={personalForm.nationality} onChange={(e) => setPersonalForm(p => ({ ...p, nationality: e.target.value }))} />
                  </div>
                  <div className="sm:col-span-2 space-y-2">
                    <Label>Address</Label>
                    <Input value={personalForm.address} onChange={(e) => setPersonalForm(p => ({ ...p, address: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>City</Label>
                    <Input value={personalForm.city} onChange={(e) => setPersonalForm(p => ({ ...p, city: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>State</Label>
                    <Input value={personalForm.state} onChange={(e) => setPersonalForm(p => ({ ...p, state: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Country</Label>
                    <Input value={personalForm.country} onChange={(e) => setPersonalForm(p => ({ ...p, country: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Zip Code</Label>
                    <Input value={personalForm.zipCode} onChange={(e) => setPersonalForm(p => ({ ...p, zipCode: e.target.value }))} />
                  </div>
                  <Separator className="sm:col-span-2" />
                  <p className="sm:col-span-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">Passport & Emergency</p>
                  <div className="space-y-2">
                    <Label>Passport Number</Label>
                    <Input value={personalForm.passportNumber} onChange={(e) => setPersonalForm(p => ({ ...p, passportNumber: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Passport Expiry</Label>
                    <Input type="date" value={personalForm.passportExpiry} onChange={(e) => setPersonalForm(p => ({ ...p, passportExpiry: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Emergency Contact Name</Label>
                    <Input value={personalForm.emergencyName} onChange={(e) => setPersonalForm(p => ({ ...p, emergencyName: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Emergency Phone</Label>
                    <Input value={personalForm.emergencyPhone} onChange={(e) => setPersonalForm(p => ({ ...p, emergencyPhone: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Emergency Relation</Label>
                    <Input value={personalForm.emergencyRelation} onChange={(e) => setPersonalForm(p => ({ ...p, emergencyRelation: e.target.value }))} />
                  </div>
                  <Separator className="sm:col-span-2" />
                  <p className="sm:col-span-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">Preferences</p>
                  <div className="space-y-2">
                    <Label>Preferred Countries</Label>
                    <Input value={personalForm.preferredCountries} onChange={(e) => setPersonalForm(p => ({ ...p, preferredCountries: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Preferred Courses</Label>
                    <Input value={personalForm.preferredCourses} onChange={(e) => setPersonalForm(p => ({ ...p, preferredCourses: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Budget Range</Label>
                    <Input value={personalForm.budgetRange} onChange={(e) => setPersonalForm(p => ({ ...p, budgetRange: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <Select value={personalForm.status} onValueChange={(v) => setPersonalForm(p => ({ ...p, status: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Active">Active</SelectItem>
                        <SelectItem value="Inactive">Inactive</SelectItem>
                        <SelectItem value="Graduated">Graduated</SelectItem>
                        <SelectItem value="Deferred">Deferred</SelectItem>
                        <SelectItem value="Withdrawn">Withdrawn</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2 flex gap-2 justify-end pt-2">
                    <Button variant="outline" onClick={() => setIsEditingPersonal(false)}>Cancel</Button>
                    <Button className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={handlePersonalSave} disabled={updateStudentMutation.isPending}>
                      {updateStudentMutation.isPending ? 'Saving...' : 'Save Changes'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <InfoItem icon={Mail} label="Email" value={student.email} />
                  <InfoItem icon={Phone} label="Phone" value={student.phone} />
                  {student.secondaryPhone && <InfoItem icon={Phone} label="Secondary Phone" value={student.secondaryPhone} />}
                  {student.dateOfBirth && <InfoItem icon={Calendar} label="Date of Birth" value={formatDate(student.dateOfBirth)} />}
                  {student.gender && <InfoItem label="Gender" value={student.gender} />}
                  {student.nationality && <InfoItem icon={Globe} label="Nationality" value={student.nationality} />}
                  {student.address && <InfoItem icon={MapPin} label="Address" value={`${student.address}${student.city ? ', ' + student.city : ''}${student.state ? ', ' + student.state : ''}`} />}
                  {student.country && <InfoItem label="Country" value={student.country} />}
                  {student.passportNumber && <InfoItem icon={FileText} label="Passport" value={student.passportNumber} />}
                  {student.passportExpiry && <InfoItem icon={Calendar} label="Passport Expiry" value={formatDate(student.passportExpiry)} />}
                  {student.emergencyName && <InfoItem label="Emergency Contact" value={`${student.emergencyName} (${student.emergencyRelation || 'N/A'})`} />}
                  {student.emergencyPhone && <InfoItem icon={Phone} label="Emergency Phone" value={student.emergencyPhone} />}
                  {student.preferredCountries && <InfoItem label="Preferred Countries" value={student.preferredCountries} />}
                  {student.preferredCourses && <InfoItem label="Preferred Courses" value={student.preferredCourses} />}
                  {student.budgetRange && <InfoItem label="Budget Range" value={student.budgetRange} />}
                  {student.branch && <InfoItem label="Branch" value={student.branch.name} />}
                  {student.lead && <InfoItem label="Lead Source" value={student.lead.source || 'N/A'} />}
                  <InfoItem icon={Calendar} label="Created" value={new Date(student.createdAt).toLocaleDateString()} />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Academic History Tab ───────────────────────────── */}
        <TabsContent value="academics" className="mt-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Academic History</CardTitle>
              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={openAddAcademic}>
                <Plus className="h-4 w-4 mr-1.5" /> Add
              </Button>
            </CardHeader>
            <CardContent>
              {student.academicHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No academic records yet.</p>
              ) : (
                <div className="space-y-4">
                  {student.academicHistory.map((rec) => (
                    <div key={rec.id} className="border rounded-lg p-4 hover:bg-muted/30 transition-colors">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-medium text-sm">{rec.level}</h4>
                          <p className="text-sm text-muted-foreground">{rec.institution}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditAcademic(rec)}>
                            <Save className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500" onClick={() => deleteAcademicMutation.mutate(rec.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
                        {rec.degree && <div><p className="text-xs text-muted-foreground">Degree</p><p className="text-sm">{rec.degree}</p></div>}
                        {rec.major && <div><p className="text-xs text-muted-foreground">Major</p><p className="text-sm">{rec.major}</p></div>}
                        {rec.board && <div><p className="text-xs text-muted-foreground">Board</p><p className="text-sm">{rec.board}</p></div>}
                        {rec.percentage !== null && <div><p className="text-xs text-muted-foreground">Percentage</p><p className="text-sm">{rec.percentage}%</p></div>}
                        {rec.cgpa !== null && <div><p className="text-xs text-muted-foreground">CGPA</p><p className="text-sm">{rec.cgpa}</p></div>}
                        {rec.backlogs > 0 && <div><p className="text-xs text-muted-foreground">Backlogs</p><p className="text-sm text-red-500">{rec.backlogs}</p></div>}
                        {rec.startDate && <div><p className="text-xs text-muted-foreground">Start</p><p className="text-sm">{formatDate(rec.startDate)}</p></div>}
                        {rec.endDate && <div><p className="text-xs text-muted-foreground">End</p><p className="text-sm">{formatDate(rec.endDate)}</p></div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Test Scores Tab ────────────────────────────────── */}
        <TabsContent value="tests" className="mt-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Test Scores</CardTitle>
              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={openAddTest}>
                <Plus className="h-4 w-4 mr-1.5" /> Add
              </Button>
            </CardHeader>
            <CardContent>
              {student.testScores.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No test scores recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Test</TableHead>
                        <TableHead>Overall</TableHead>
                        <TableHead className="hidden sm:table-cell">Reading</TableHead>
                        <TableHead className="hidden sm:table-cell">Writing</TableHead>
                        <TableHead className="hidden sm:table-cell">Listening</TableHead>
                        <TableHead className="hidden sm:table-cell">Speaking</TableHead>
                        <TableHead className="hidden md:table-cell">Test Date</TableHead>
                        <TableHead className="hidden md:table-cell">Expiry</TableHead>
                        <TableHead className="hidden lg:table-cell">Status</TableHead>
                        <TableHead className="w-[80px]" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {student.testScores.map((t) => {
                        const isExpired = t.expiryDate && new Date(t.expiryDate) < new Date()
                        return (
                          <TableRow key={t.id}>
                            <TableCell className="font-medium">{t.testType}</TableCell>
                            <TableCell>
                              <span className={isExpired ? 'text-red-500 line-through' : 'font-semibold'}>
                                {t.overallScore ?? '—'}
                              </span>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">{t.readingScore ?? '—'}</TableCell>
                            <TableCell className="hidden sm:table-cell">{t.writingScore ?? '—'}</TableCell>
                            <TableCell className="hidden sm:table-cell">{t.listeningScore ?? '—'}</TableCell>
                            <TableCell className="hidden sm:table-cell">{t.speakingScore ?? '—'}</TableCell>
                            <TableCell className="hidden md:table-cell">{formatDate(t.testDate)}</TableCell>
                            <TableCell className="hidden md:table-cell">{formatDate(t.expiryDate)}</TableCell>
                            <TableCell className="hidden lg:table-cell">
                              {isExpired ? (
                                <Badge variant="destructive" className="text-xs">Expired</Badge>
                              ) : (
                                <Badge variant="outline" className="text-xs border-emerald-200 text-emerald-700">Valid</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-1">
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditTest(t)}>
                                  <Save className="h-3.5 w-3.5" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500" onClick={() => deleteTestMutation.mutate(t.id)}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Documents Tab ──────────────────────────────────── */}
        <TabsContent value="documents" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Document Checklist</CardTitle>
            </CardHeader>
            <CardContent>
              {student.documents.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No documents uploaded yet.</p>
              ) : (
                <div className="space-y-3">
                  {student.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <FileText className={`h-5 w-5 ${doc.status === 'Verified' ? 'text-emerald-500' : doc.status === 'Rejected' ? 'text-red-500' : 'text-muted-foreground'}`} />
                        <div>
                          <p className="text-sm font-medium">{doc.name || doc.type}</p>
                          <p className="text-xs text-muted-foreground">{doc.type} · v{doc.version}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={doc.status} />
                        {doc.reviewNotes && (
                          <Badge variant="outline" className="text-xs">{doc.reviewNotes}</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Applications Tab ───────────────────────────────── */}
        <TabsContent value="applications" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Applications</CardTitle>
            </CardHeader>
            <CardContent>
              {student.applications.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No applications yet.</p>
              ) : (
                <div className="space-y-3">
                  {student.applications.map((app) => (
                    <div key={app.id} className="border rounded-lg p-4 hover:bg-muted/30 transition-colors">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-medium text-sm">{app.university.name}</h4>
                          <p className="text-xs text-muted-foreground">
                            {app.university.country}{app.university.city ? `, ${app.university.city}` : ''}
                            {app.course ? ` · ${app.course.name}` : ''}
                          </p>
                        </div>
                        <Badge variant="outline" className={`text-xs ${APP_STAGE_STYLES[app.stage] || ''}`}>
                          {app.stage}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        {app.appliedDate && <span>Applied: {formatDate(app.appliedDate)}</span>}
                        {app.deadline && <span>Deadline: {formatDate(app.deadline)}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Timeline Tab ───────────────────────────────────── */}
        <TabsContent value="timeline" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Activity Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              {timelineLoading ? (
                <TableSkeleton rows={5} cols={2} />
              ) : timeline.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No activity recorded yet.</p>
              ) : (
                <div className="relative space-y-0">
                  {timeline.map((entry, idx) => (
                    <div key={entry.id} className="flex gap-4 pb-6 last:pb-0">
                      <div className="flex flex-col items-center">
                        <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0 text-sm">
                          {TIMELINE_ICONS[entry.type] || '📌'}
                        </div>
                        {idx < timeline.length - 1 && <div className="w-px flex-1 bg-border mt-2" />}
                      </div>
                      <div className="flex-1 min-w-0 pt-1">
                        <p className="text-sm font-medium">{entry.title}</p>
                        {entry.description && <p className="text-xs text-muted-foreground mt-0.5">{entry.description}</p>}
                        <p className="text-xs text-muted-foreground/60 mt-1">{new Date(entry.date).toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Communications Tab ─────────────────────────────── */}
        <TabsContent value="communications" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Communication History</CardTitle>
            </CardHeader>
            <CardContent>
              {student.communications.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No communications recorded.</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {student.communications.map((comm) => (
                    <div key={comm.id} className="border rounded-lg p-4 hover:bg-muted/30 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">{comm.type}</Badge>
                          <Badge variant="secondary" className="text-xs">{comm.direction}</Badge>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(comm.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      {comm.subject && <p className="text-sm font-medium mt-2">{comm.subject}</p>}
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-3">{comm.content}</p>
                      <p className="text-xs text-muted-foreground/60 mt-2">By {comm.counselor.name}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Finance Tab ────────────────────────────────────── */}
        <TabsContent value="finance" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payment History</CardTitle>
            </CardHeader>
            <CardContent>
              {student.payments.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No payment records.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Currency</TableHead>
                        <TableHead className="hidden sm:table-cell">Status</TableHead>
                        <TableHead className="hidden md:table-cell">Due Date</TableHead>
                        <TableHead className="hidden md:table-cell">Paid Date</TableHead>
                        <TableHead className="hidden lg:table-cell">Invoice</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {student.payments.map((pay) => (
                        <TableRow key={pay.id}>
                          <TableCell className="font-medium">{pay.type}</TableCell>
                          <TableCell>{pay.amount.toLocaleString()}</TableCell>
                          <TableCell>{pay.currency}</TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <StatusBadge status={pay.status} />
                          </TableCell>
                          <TableCell className="hidden md:table-cell">{formatDate(pay.dueDate)}</TableCell>
                          <TableCell className="hidden md:table-cell">{formatDate(pay.paidDate)}</TableCell>
                          <TableCell className="hidden lg:table-cell">{pay.invoiceNumber || '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ─── Academic Dialog ──────────────────────────────────── */}
      <Dialog open={showAcademicDialog} onOpenChange={(open) => { if (!open) { setShowAcademicDialog(false); setEditingAcademic(null) } }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingAcademic ? 'Edit Academic Record' : 'Add Academic Record'}</DialogTitle>
            <DialogDescription>Enter the educational qualification details.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Level *</Label>
                <Select value={academicForm.level} onValueChange={(v) => setAcademicForm(f => ({ ...f, level: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
                  <SelectContent>
                    {ACADEMIC_LEVELS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Institution *</Label>
                <Input value={academicForm.institution} onChange={(e) => setAcademicForm(f => ({ ...f, institution: e.target.value }))} placeholder="University name" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Degree</Label>
                <Input value={academicForm.degree} onChange={(e) => setAcademicForm(f => ({ ...f, degree: e.target.value }))} placeholder="B.Tech, B.Sc..." />
              </div>
              <div className="space-y-2">
                <Label>Major</Label>
                <Input value={academicForm.major} onChange={(e) => setAcademicForm(f => ({ ...f, major: e.target.value }))} placeholder="Computer Science" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Board / University</Label>
              <Input value={academicForm.board} onChange={(e) => setAcademicForm(f => ({ ...f, board: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input type="date" value={academicForm.startDate} onChange={(e) => setAcademicForm(f => ({ ...f, startDate: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input type="date" value={academicForm.endDate} onChange={(e) => setAcademicForm(f => ({ ...f, endDate: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Percentage</Label>
                <Input type="number" step="0.01" value={academicForm.percentage} onChange={(e) => setAcademicForm(f => ({ ...f, percentage: e.target.value }))} placeholder="85.5" />
              </div>
              <div className="space-y-2">
                <Label>CGPA</Label>
                <Input type="number" step="0.01" value={academicForm.cgpa} onChange={(e) => setAcademicForm(f => ({ ...f, cgpa: e.target.value }))} placeholder="8.5" />
              </div>
              <div className="space-y-2">
                <Label>Backlogs</Label>
                <Input type="number" value={academicForm.backlogs} onChange={(e) => setAcademicForm(f => ({ ...f, backlogs: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAcademicDialog(false)}>Cancel</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={handleAcademicSave} disabled={addAcademicMutation.isPending || updateAcademicMutation.isPending}>
              {editingAcademic ? 'Update' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Test Score Dialog ────────────────────────────────── */}
      <Dialog open={showTestDialog} onOpenChange={(open) => { if (!open) { setShowTestDialog(false); setEditingTest(null) } }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTest ? 'Edit Test Score' : 'Add Test Score'}</DialogTitle>
            <DialogDescription>Enter the test score details.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Test Type *</Label>
              <Select value={testForm.testType} onValueChange={(v) => setTestForm(f => ({ ...f, testType: v }))}>
                <SelectTrigger><SelectValue placeholder="Select test type" /></SelectTrigger>
                <SelectContent>
                  {TEST_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Overall Score</Label>
                <Input type="number" step="0.1" value={testForm.overallScore} onChange={(e) => setTestForm(f => ({ ...f, overallScore: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Reading Score</Label>
                <Input type="number" step="0.1" value={testForm.readingScore} onChange={(e) => setTestForm(f => ({ ...f, readingScore: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Writing Score</Label>
                <Input type="number" step="0.1" value={testForm.writingScore} onChange={(e) => setTestForm(f => ({ ...f, writingScore: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Listening Score</Label>
                <Input type="number" step="0.1" value={testForm.listeningScore} onChange={(e) => setTestForm(f => ({ ...f, listeningScore: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Speaking Score</Label>
                <Input type="number" step="0.1" value={testForm.speakingScore} onChange={(e) => setTestForm(f => ({ ...f, speakingScore: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Quantitative Score</Label>
                <Input type="number" step="0.1" value={testForm.quantitativeScore} onChange={(e) => setTestForm(f => ({ ...f, quantitativeScore: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Verbal Score</Label>
                <Input type="number" step="0.1" value={testForm.verbalScore} onChange={(e) => setTestForm(f => ({ ...f, verbalScore: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Test Date</Label>
                <Input type="date" value={testForm.testDate} onChange={(e) => setTestForm(f => ({ ...f, testDate: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Expiry Date</Label>
              <Input type="date" value={testForm.expiryDate} onChange={(e) => setTestForm(f => ({ ...f, expiryDate: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTestDialog(false)}>Cancel</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={handleTestSave} disabled={addTestMutation.isPending || updateTestMutation.isPending}>
              {editingTest ? 'Update' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── InfoItem helper ────────────────────────────────────────────────

function InfoItem({ icon: Icon, label, value }: { icon?: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium flex items-center gap-1.5">
        {Icon && <Icon className="h-3.5 w-3.5 text-muted-foreground" />}
        {value}
      </p>
    </div>
  )
}

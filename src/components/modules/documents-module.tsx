'use client'

import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Folder,
  Plus,
  Upload,
  Download,
  FileCheck,
  FileWarning,
  FileX,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Search,
  Filter,
  Eye,
  Trash2,
  FileText,
  Calendar,
  X,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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

interface Document {
  id: string
  studentId: string
  type: string
  name?: string | null
  fileUrl?: string | null
  fileSize?: number | null
  mimeType?: string | null
  version: number
  status: string
  reviewNotes?: string | null
  reviewedBy?: string | null
  reviewedAt?: string | null
  expiryDate?: string | null
  uploadedBy?: string | null
  createdAt: string
  updatedAt: string
  student?: { id: string; firstName: string; lastName: string }
}

// ==================== Constants ====================

const DOCUMENT_TYPES = [
  'Passport',
  'Academic Transcripts (10th)',
  'Academic Transcripts (12th)',
  'Academic Transcripts (Graduation)',
  'IELTS Certificate',
  'TOEFL Certificate',
  'SOP',
  'LOR 1',
  'LOR 2',
  'LOR 3',
  'CV/Resume',
  'Bank Statement',
  'Visa Application',
  'Health Insurance',
] as const

const DOCUMENT_TYPE_ICONS: Record<string, string> = {
  Passport: '🛂',
  'Academic Transcripts (10th)': '📄',
  'Academic Transcripts (12th)': '📄',
  'Academic Transcripts (Graduation)': '📄',
  'IELTS Certificate': '📝',
  'TOEFL Certificate': '📝',
  SOP: '✍️',
  'LOR 1': '✉️',
  'LOR 2': '✉️',
  'LOR 3': '✉️',
  'CV/Resume': '📋',
  'Bank Statement': '🏦',
  'Visa Application': '🛃',
  'Health Insurance': '🏥',
}

const STATUS_STYLES: Record<string, string> = {
  'Not Uploaded': 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700',
  Uploaded: 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  'Under Review': 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  Approved: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  Rejected: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
}

const STATUS_ICONS: Record<string, React.ReactNode> = {
  'Not Uploaded': <FileX className="h-3.5 w-3.5" />,
  Uploaded: <FileText className="h-3.5 w-3.5" />,
  'Under Review': <FileWarning className="h-3.5 w-3.5" />,
  Approved: <FileCheck className="h-3.5 w-3.5" />,
  Rejected: <XCircle className="h-3.5 w-3.5" />,
}

function formatDate(date?: string | null): string {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getExpiryWarning(expiryDate?: string | null): { isExpiring: boolean; days: number } {
  if (!expiryDate) return { isExpiring: false, days: -1 }
  const days = Math.ceil((new Date(expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  return { isExpiring: days >= 0 && days <= 30, days }
}

// ==================== Component ====================

export function DocumentsModule() {
  const queryClient = useQueryClient()
  const [selectedStudentId, setSelectedStudentId] = useState<string>('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterType, setFilterType] = useState<string>('all')
  const [showUploadDialog, setShowUploadDialog] = useState(false)
  const [showReviewDialog, setShowReviewDialog] = useState(false)
  const [reviewDoc, setReviewDoc] = useState<Document | null>(null)

  // Fetch students
  const { data: studentsData } = useQuery({
    queryKey: ['students-doc'],
    queryFn: () => apiGet<{ data: StudentOption[] }>('/api/students', { limit: '100' }),
  })

  const students = studentsData?.data || []

  // Fetch student documents
  const { data: docsData, isLoading: docsLoading } = useQuery({
    queryKey: ['student-documents', selectedStudentId],
    queryFn: () => apiGet<{ data: Document[] }>(`/api/students/${selectedStudentId}/documents`),
    enabled: !!selectedStudentId,
  })

  // Fetch all documents (for non-student-specific view)
  const { data: allDocsData, isLoading: allDocsLoading } = useQuery({
    queryKey: ['documents-all', filterStatus, filterType],
    queryFn: () => {
      const params: Record<string, string> = { limit: '100' }
      if (filterStatus !== 'all') params.status = filterStatus
      if (filterType !== 'all') params.type = filterType
      return apiGet<{ data: Document[]; total: number }>('/api/documents', params)
    },
    enabled: !selectedStudentId,
  })

  const studentDocs = docsData?.data || []
  const allDocs = allDocsData?.data || []
  const documents = selectedStudentId ? studentDocs : allDocs

  // Create document checklist from student docs
  const documentChecklist = useMemo(() => {
    if (!selectedStudentId) return []

    const docMap = new Map(documents.map((d) => [d.type, d]))

    return DOCUMENT_TYPES.map((type) => {
      const existing = docMap.get(type)
      return existing || {
        id: `missing-${type}`,
        studentId: selectedStudentId,
        type,
        name: null,
        fileUrl: null,
        fileSize: null,
        mimeType: null,
        version: 0,
        status: 'Not Uploaded',
        reviewNotes: null,
        reviewedBy: null,
        reviewedAt: null,
        expiryDate: null,
        uploadedBy: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    })
  }, [selectedStudentId, documents])

  // Stats
  const stats = useMemo(() => {
    const all = selectedStudentId ? documentChecklist : documents
    return {
      total: all.length,
      notUploaded: all.filter((d) => d.status === 'Not Uploaded').length,
      uploaded: all.filter((d) => d.status === 'Uploaded' || d.status === 'Under Review').length,
      approved: all.filter((d) => d.status === 'Approved').length,
      rejected: all.filter((d) => d.status === 'Rejected').length,
    }
  }, [selectedStudentId, documentChecklist, documents])

  // Upload document mutation
  const uploadMutation = useMutation({
    mutationFn: ({ studentId, body }: { studentId: string; body: Record<string, unknown> }) =>
      apiPost(`/api/students/${studentId}/documents`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-documents', selectedStudentId] })
      queryClient.invalidateQueries({ queryKey: ['documents-all'] })
      setShowUploadDialog(false)
      toast.success('Document uploaded successfully')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to upload document'),
  })

  // Review document mutation
  const reviewMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiPut(`/api/documents/${id}`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-documents', selectedStudentId] })
      queryClient.invalidateQueries({ queryKey: ['documents-all'] })
      setShowReviewDialog(false)
      setReviewDoc(null)
      toast.success('Document review updated')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to review document'),
  })

  // Delete document mutation
  const deleteDocMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/documents/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-documents', selectedStudentId] })
      queryClient.invalidateQueries({ queryKey: ['documents-all'] })
      toast.success('Document deleted')
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to delete document'),
  })

  // Bulk download
  const handleBulkDownload = async () => {
    if (!selectedStudentId) return
    try {
      const data = await apiGet<{ data: { studentId: string; studentName: string; documents: Document[]; totalDocuments: number; totalSize: number } }>(`/api/documents/bulk-download/${selectedStudentId}`)
      toast.success(`${data.data.totalDocuments} documents ready for download (${formatFileSize(data.data.totalSize)})`)
    } catch {
      toast.error('Failed to prepare bulk download')
    }
  }

  const handleReview = (doc: Document) => {
    setReviewDoc(doc)
    setShowReviewDialog(true)
  }

  const selectedStudent = students.find((s) => s.id === selectedStudentId)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents"
        description="Manage student documents and files"
        icon={Folder}
        breadcrumbs={[{ label: 'CRM' }, { label: 'Documents' }]}
        actions={
          <div className="flex gap-2">
            {selectedStudentId && (
              <Button variant="outline" size="sm" onClick={handleBulkDownload}>
                <Download className="h-4 w-4 mr-1.5" />
                <span className="hidden sm:inline">Bulk Download</span>
              </Button>
            )}
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => setShowUploadDialog(true)}
              disabled={!selectedStudentId}
            >
              <Upload className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">Upload</span>
            </Button>
          </div>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total', value: stats.total, color: 'text-foreground' },
          { label: 'Not Uploaded', value: stats.notUploaded, color: 'text-gray-600 dark:text-gray-400' },
          { label: 'Uploaded/Review', value: stats.uploaded, color: 'text-sky-600' },
          { label: 'Approved', value: stats.approved, color: 'text-emerald-600' },
          { label: 'Rejected', value: stats.rejected, color: 'text-red-600' },
        ].map((item) => (
          <Card key={item.label} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Student Selector */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex-1 min-w-[240px] max-w-sm">
          <Select value={selectedStudentId} onValueChange={(v) => setSelectedStudentId(v)}>
            <SelectTrigger className={students.length === 0 ? 'border-amber-200 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20' : ''}>
              <SelectValue placeholder={students.length === 0 ? "No students found - check API" : "Select a student to view documents..."} />
            </SelectTrigger>
            <SelectContent>
              {students.length === 0 ? (
                <div className="p-2 text-xs text-muted-foreground">No students available</div>
              ) : (
                students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} — {s.email}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>
        {selectedStudentId && (
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setSelectedStudentId('')}>
            <X className="h-3 w-3 mr-1" /> Clear selection
          </Button>
        )}
        {!selectedStudentId && (
          <span className="text-xs text-muted-foreground italic">Select a student to enable upload</span>
        )}
      </div>

      {/* All Documents View (no student selected) */}
      {!selectedStudentId && (
        <>
          {/* Filters */}
          <div className="flex flex-wrap gap-3 items-center">
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[160px] h-8 text-sm">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {['Not Uploaded', 'Uploaded', 'Under Review', 'Approved', 'Rejected'].map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-[220px] h-8 text-sm">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {DOCUMENT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {allDocsLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-4 space-y-2">
                    <div className="h-4 bg-muted rounded w-1/3" />
                    <div className="h-3 bg-muted rounded w-1/2" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Document</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead className="hidden sm:table-cell">Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden md:table-cell">Uploaded</TableHead>
                      <TableHead className="hidden md:table-cell">Expiry</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allDocs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                          No documents found. Select a student or adjust filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      allDocs.map((doc) => (
                        <TableRow key={doc.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="h-8 w-8 rounded-lg bg-red-50 dark:bg-red-950/30 flex items-center justify-center shrink-0 text-sm">
                                {DOCUMENT_TYPE_ICONS[doc.type] || '📄'}
                              </div>
                              <div>
                                <p className="text-sm font-medium">{doc.name || doc.type}</p>
                                <p className="text-xs text-muted-foreground">{formatFileSize(doc.fileSize)}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm">{doc.student ? `${doc.student.firstName} ${doc.student.lastName}` : '—'}</span>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <span className="text-xs text-muted-foreground">{doc.type}</span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <Badge variant="outline" className={`text-xs ${STATUS_STYLES[doc.status] || ''}`}>
                                <span className="flex items-center gap-1">
                                  {STATUS_ICONS[doc.status]}
                                  {doc.status}
                                </span>
                              </Badge>
                              {getExpiryWarning(doc.expiryDate).isExpiring && (
                                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <span className="text-xs text-muted-foreground">{formatDate(doc.createdAt)}</span>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {doc.expiryDate ? (
                              <span className={`text-xs ${getExpiryWarning(doc.expiryDate).isExpiring ? 'text-amber-600 font-semibold' : 'text-muted-foreground'}`}>
                                {formatDate(doc.expiryDate)}
                                {getExpiryWarning(doc.expiryDate).days >= 0 && (
                                  <span className="ml-1">({getExpiryWarning(doc.expiryDate).days}d)</span>
                                )}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {doc.status === 'Uploaded' || doc.status === 'Under Review' ? (
                                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleReview(doc)}>
                                  <Eye className="h-3.5 w-3.5 mr-1" /> Review
                                </Button>
                              ) : doc.status === 'Approved' ? (
                                <Badge variant="outline" className="text-xs text-emerald-600">
                                  <CheckCircle2 className="h-3 w-3 mr-0.5" /> Verified
                                </Badge>
                              ) : doc.status === 'Rejected' ? (
                                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleReview(doc)}>
                                  <Eye className="h-3.5 w-3.5 mr-1" /> Review
                                </Button>
                              ) : null}
                              {doc.id && !doc.id.startsWith('missing-') && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive hover:text-destructive"
                                  onClick={() => {
                                    if (confirm('Delete this document?')) deleteDocMutation.mutate(doc.id)
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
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
        </>
      )}

      {/* Student Document Checklist */}
      {selectedStudentId && (
        <>
          {/* Student info bar */}
          <Card className="border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">
                    {selectedStudent ? `${selectedStudent.firstName} ${selectedStudent.lastName}` : 'Student'} — Document Checklist
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {stats.approved}/{stats.total} documents approved
                  </p>
                </div>
                <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all"
                    style={{ width: `${stats.total > 0 ? (stats.approved / stats.total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {docsLoading ? (
            <div className="space-y-3">
              {[...Array(8)].map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-muted rounded-lg" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-muted rounded w-1/3" />
                        <div className="h-3 bg-muted rounded w-1/2" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid gap-3">
              {documentChecklist.map((doc) => {
                const expiryInfo = getExpiryWarning(doc.expiryDate)
                return (
                  <Card key={doc.id} className="hover:shadow-sm transition-all">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3 sm:gap-4">
                        {/* Icon */}
                        <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center text-lg shrink-0">
                          {DOCUMENT_TYPE_ICONS[doc.type] || '📄'}
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-semibold">{doc.type}</h4>
                            <Badge variant="outline" className={`text-xs ${STATUS_STYLES[doc.status] || ''}`}>
                              <span className="flex items-center gap-1">
                                {STATUS_ICONS[doc.status]}
                                {doc.status}
                              </span>
                            </Badge>
                            {expiryInfo.isExpiring && (
                              <Badge variant="outline" className="text-xs bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800">
                                <AlertTriangle className="h-3 w-3 mr-0.5" />
                                Expiring in {expiryInfo.days}d
                              </Badge>
                            )}
                            {doc.version > 0 && (
                              <span className="text-[10px] text-muted-foreground">v{doc.version}</span>
                            )}
                          </div>

                          <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                            {doc.name && <span>{doc.name}</span>}
                            {doc.fileSize && <span>{formatFileSize(doc.fileSize)}</span>}
                            {doc.expiryDate && (
                              <span className={`flex items-center gap-1 ${expiryInfo.isExpiring ? 'text-amber-600 font-medium' : ''}`}>
                                <Calendar className="h-3 w-3" />
                                Expires: {formatDate(doc.expiryDate)}
                              </span>
                            )}
                            {doc.createdAt && <span>Updated: {formatDate(doc.createdAt)}</span>}
                          </div>

                          {doc.status === 'Rejected' && doc.reviewNotes && (
                            <p className="text-xs text-red-600 mt-1 bg-red-50 dark:bg-red-950/20 px-2 py-1 rounded">
                              <span className="font-semibold">Rejection reason: </span>{doc.reviewNotes}
                            </p>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          {doc.status === 'Not Uploaded' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                              onClick={() => setShowUploadDialog(true)}
                            >
                              <Upload className="h-3.5 w-3.5 mr-1" /> Upload
                            </Button>
                          )}
                          {(doc.status === 'Uploaded' || doc.status === 'Under Review') && !doc.id.startsWith('missing-') && (
                            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => handleReview(doc)}>
                              <Eye className="h-3.5 w-3.5 mr-1" /> Review
                            </Button>
                          )}
                          {doc.status === 'Approved' && (
                            <Badge variant="outline" className="text-xs text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30">
                              <CheckCircle2 className="h-3 w-3 mr-0.5" /> Verified
                            </Badge>
                          )}
                          {doc.status === 'Rejected' && !doc.id.startsWith('missing-') && (
                            <>
                              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => handleReview(doc)}>
                                <Eye className="h-3.5 w-3.5 mr-1" /> Re-review
                              </Button>
                              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setShowUploadDialog(true)}>
                                <Upload className="h-3.5 w-3.5 mr-1" /> Re-upload
                              </Button>
                            </>
                          )}
                          {!doc.id.startsWith('missing-') && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={() => {
                                if (confirm('Delete this document?')) deleteDocMutation.mutate(doc.id)
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* ==================== Upload Document Dialog ==================== */}
      <UploadDocumentDialog
        open={showUploadDialog}
        onOpenChange={setShowUploadDialog}
        studentId={selectedStudentId}
        onSubmit={(body) => {
          if (!selectedStudentId) return
          uploadMutation.mutate({ studentId: selectedStudentId, body })
        }}
        isSubmitting={uploadMutation.isPending}
      />

      {/* ==================== Review Document Dialog ==================== */}
      <ReviewDocumentDialog
        open={showReviewDialog}
        onOpenChange={(open) => { if (!open) { setShowReviewDialog(false); setReviewDoc(null) } }}
        document={reviewDoc}
        onSubmit={(body) => {
          if (!reviewDoc) return
          reviewMutation.mutate({ id: reviewDoc.id, body })
        }}
        isSubmitting={reviewMutation.isPending}
      />
    </div>
  )
}

// ==================== Upload Document Dialog ====================

function UploadDocumentDialog({
  open,
  onOpenChange,
  studentId,
  onSubmit,
  isSubmitting,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  studentId: string
  onSubmit: (body: Record<string, unknown>) => void
  isSubmitting: boolean
}) {
  const [form, setForm] = useState({
    type: '',
    name: '',
    expiryDate: '',
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.type) return
    onSubmit({
      type: form.type,
      name: form.name || form.type,
      fileUrl: `/uploads/documents/${studentId}_${form.type.replace(/\s+/g, '_')}_${Date.now()}.pdf`,
      fileSize: Math.floor(Math.random() * 5000000) + 100000,
      mimeType: 'application/pdf',
      expiryDate: form.expiryDate || null,
    })
    setForm({ type: '', name: '', expiryDate: '' })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Document</DialogTitle>
          <DialogDescription>Upload a document for the selected student.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label>Document Type *</Label>
            <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v }))}>
              <SelectTrigger><SelectValue placeholder="Select document type" /></SelectTrigger>
              <SelectContent>
                {DOCUMENT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{DOCUMENT_TYPE_ICONS[t]} {t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Document Name</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Auto-filled if empty"
            />
          </div>
          <div className="space-y-1">
            <Label>File Upload</Label>
            <div className="border-2 border-dashed rounded-lg p-6 text-center bg-muted/30">
              <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
              <p className="text-sm text-muted-foreground mt-2">Click to browse or drag and drop</p>
              <p className="text-xs text-muted-foreground mt-1">PDF, JPG, PNG up to 10MB</p>
              <Input
                type="file"
                className="hidden"
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
              />
              <Button type="button" variant="outline" size="sm" className="mt-3">
                Browse Files
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Note: File upload is simulated in this demo.
            </p>
          </div>
          <div className="space-y-1">
            <Label>Expiry Date (if applicable)</Label>
            <Input type="date" value={form.expiryDate} onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white" disabled={isSubmitting || !form.type}>
              {isSubmitting ? 'Uploading...' : 'Upload Document'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ==================== Review Document Dialog ====================

function ReviewDocumentDialog({
  open,
  onOpenChange,
  document,
  onSubmit,
  isSubmitting,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  document: Document | null
  onSubmit: (body: Record<string, unknown>) => void
  isSubmitting: boolean
}) {
  const [reviewAction, setReviewAction] = useState<string>('')
  const [reviewNotes, setReviewNotes] = useState('')

  if (!document) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewAction) return
    onSubmit({
      status: reviewAction,
      reviewNotes: reviewNotes || null,
    })
    setReviewAction('')
    setReviewNotes('')
  }

  const expiryInfo = getExpiryWarning(document.expiryDate)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Review Document</DialogTitle>
          <DialogDescription>
            {document.type} — {document.name || 'No name'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Document info */}
          <div className="bg-muted/50 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{document.type}</span>
              <Badge variant="outline" className={`text-xs ${STATUS_STYLES[document.status] || ''}`}>
                {document.status}
              </Badge>
            </div>
            {document.fileSize && (
              <p className="text-xs text-muted-foreground">File size: {formatFileSize(document.fileSize)}</p>
            )}
            {document.expiryDate && (
              <p className={`text-xs flex items-center gap-1 ${expiryInfo.isExpiring ? 'text-amber-600 font-semibold' : 'text-muted-foreground'}`}>
                <Calendar className="h-3 w-3" />
                Expires: {formatDate(document.expiryDate)}
                {expiryInfo.isExpiring && ` (${expiryInfo.days} days)`}
              </p>
            )}
            {document.reviewNotes && (
              <p className="text-xs text-muted-foreground">Previous notes: {document.reviewNotes}</p>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <Label>Review Decision *</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={reviewAction === 'Approved' ? 'default' : 'outline'}
                  className={`flex-1 ${reviewAction === 'Approved' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''}`}
                  onClick={() => setReviewAction('Approved')}
                >
                  <CheckCircle2 className="h-4 w-4 mr-1" /> Approve
                </Button>
                <Button
                  type="button"
                  variant={reviewAction === 'Rejected' ? 'default' : 'outline'}
                  className={`flex-1 ${reviewAction === 'Rejected' ? 'bg-red-600 hover:bg-red-700 text-white' : ''}`}
                  onClick={() => setReviewAction('Rejected')}
                >
                  <XCircle className="h-4 w-4 mr-1" /> Reject
                </Button>
                <Button
                  type="button"
                  variant={reviewAction === 'Under Review' ? 'default' : 'outline'}
                  className={`flex-1 ${reviewAction === 'Under Review' ? 'bg-amber-600 hover:bg-amber-700 text-white' : ''}`}
                  onClick={() => setReviewAction('Under Review')}
                >
                  <Clock className="h-4 w-4 mr-1" /> Pending
                </Button>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Review Notes</Label>
              <Textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Add review notes..."
                rows={3}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button
                type="submit"
                disabled={isSubmitting || !reviewAction}
                className={
                  reviewAction === 'Approved'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : reviewAction === 'Rejected'
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-amber-600 hover:bg-amber-700 text-white'
                }
              >
                {isSubmitting ? 'Updating...' : `Mark as ${reviewAction}`}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}

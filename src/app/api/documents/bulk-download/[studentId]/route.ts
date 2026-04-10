import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { studentId } = await params

    const student = await db.student.findUnique({
      where: { id: studentId },
      select: { id: true, branchId: true },
    })

    if (!student) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (student.branchId && student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    const documents = await db.document.findMany({
      where: {
        studentId,
        fileUrl: { not: null },
      },
      select: {
        id: true,
        name: true,
        type: true,
        fileUrl: true,
        fileSize: true,
        mimeType: true,
        version: true,
        status: true,
      },
      orderBy: { type: 'asc' },
    })

    return NextResponse.json({
      data: {
        studentId,
        studentName: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
        documents,
        totalDocuments: documents.length,
        totalSize: documents.reduce((sum, d) => sum + (d.fileSize || 0), 0),
      },
    })
  } catch (error) {
    console.error('Bulk download error:', error)
    return NextResponse.json({ error: 'Failed to fetch documents for download.' }, { status: 500 })
  }
}

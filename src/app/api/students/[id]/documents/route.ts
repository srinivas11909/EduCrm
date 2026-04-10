import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const student = await db.student.findUnique({
      where: { id },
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
      where: { studentId: id },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ data: documents })
  } catch (error) {
    console.error('Get student documents error:', error)
    return NextResponse.json({ error: 'Failed to fetch documents.' }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const student = await db.student.findUnique({
      where: { id },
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

    const body = await request.json()
    const { type, name, fileUrl, fileSize, mimeType, expiryDate } = body

    if (!type) {
      return NextResponse.json({ error: 'Document type is required.' }, { status: 400 })
    }

    const document = await db.document.create({
      data: {
        studentId: id,
        type,
        name,
        fileUrl,
        fileSize,
        mimeType,
        status: fileUrl ? 'Uploaded' : 'Not Uploaded',
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        uploadedBy: user.id,
      },
    })

    return NextResponse.json({ data: document }, { status: 201 })
  } catch (error) {
    console.error('Upload document error:', error)
    return NextResponse.json({ error: 'Failed to upload document.' }, { status: 500 })
  }
}

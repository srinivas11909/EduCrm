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

    const document = await db.document.findUnique({
      where: { id },
      include: {
        student: {
          select: { id: true, firstName: true, lastName: true, branchId: true },
        },
      },
    })

    if (!document) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (document.student.branchId && document.student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    return NextResponse.json({ data: document })
  } catch (error) {
    console.error('Get document error:', error)
    return NextResponse.json({ error: 'Failed to fetch document.' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const existing = await db.document.findUnique({
      where: { id },
      include: { student: { select: { branchId: true } } },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (existing.student.branchId && existing.student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    const body = await request.json()
    const { status, reviewNotes, name, type, expiryDate } = body

    const updateData: Record<string, unknown> = {}
    if (status !== undefined) updateData.status = status
    if (reviewNotes !== undefined) updateData.reviewNotes = reviewNotes
    if (name !== undefined) updateData.name = name
    if (type !== undefined) updateData.type = type
    if (expiryDate !== undefined) updateData.expiryDate = expiryDate ? new Date(expiryDate) : null

    // If status changed to Reviewed/Approved/Rejected, set reviewer info
    if (status && ['Approved', 'Rejected'].includes(status)) {
      updateData.reviewedBy = user.id
      updateData.reviewedAt = new Date()
    }

    const document = await db.document.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({ data: document })
  } catch (error) {
    console.error('Update document error:', error)
    return NextResponse.json({ error: 'Failed to update document.' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const existing = await db.document.findUnique({
      where: { id },
      include: { student: { select: { branchId: true } } },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (existing.student.branchId && existing.student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    await db.document.delete({ where: { id } })

    return NextResponse.json({ message: 'Document deleted successfully.' })
  } catch (error) {
    console.error('Delete document error:', error)
    return NextResponse.json({ error: 'Failed to delete document.' }, { status: 500 })
  }
}

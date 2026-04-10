import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; acid: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { acid } = await params

    const existing = await db.academicHistory.findUnique({ where: { id: acid } })
    if (!existing) {
      return NextResponse.json({ error: 'Academic record not found.' }, { status: 404 })
    }

    // Branch scoping via student
    const student = await db.student.findUnique({
      where: { id: existing.studentId },
      select: { branchId: true },
    })
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (student?.branchId && student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    const body = await request.json()
    const {
      level, institution, board, startDate, endDate,
      percentage, cgpa, backlogs, degree, major, transcript,
    } = body

    const updateData: Record<string, unknown> = {}
    if (level !== undefined) updateData.level = level
    if (institution !== undefined) updateData.institution = institution
    if (board !== undefined) updateData.board = board
    if (startDate !== undefined) updateData.startDate = startDate ? new Date(startDate) : null
    if (endDate !== undefined) updateData.endDate = endDate ? new Date(endDate) : null
    if (percentage !== undefined) updateData.percentage = percentage
    if (cgpa !== undefined) updateData.cgpa = cgpa
    if (backlogs !== undefined) updateData.backlogs = backlogs
    if (degree !== undefined) updateData.degree = degree
    if (major !== undefined) updateData.major = major
    if (transcript !== undefined) updateData.transcript = transcript

    const academic = await db.academicHistory.update({
      where: { id: acid },
      data: updateData,
    })

    return NextResponse.json({ data: academic })
  } catch (error) {
    console.error('Update academic record error:', error)
    return NextResponse.json({ error: 'Failed to update academic record.' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; acid: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { acid } = await params

    const existing = await db.academicHistory.findUnique({ where: { id: acid } })
    if (!existing) {
      return NextResponse.json({ error: 'Academic record not found.' }, { status: 404 })
    }

    const student = await db.student.findUnique({
      where: { id: existing.studentId },
      select: { branchId: true },
    })
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (student?.branchId && student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    await db.academicHistory.delete({ where: { id: acid } })

    return NextResponse.json({ message: 'Academic record deleted successfully.' })
  } catch (error) {
    console.error('Delete academic record error:', error)
    return NextResponse.json({ error: 'Failed to delete academic record.' }, { status: 500 })
  }
}

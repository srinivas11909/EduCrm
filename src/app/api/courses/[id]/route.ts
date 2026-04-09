import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const existing = await db.course.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Course not found.' }, { status: 404 })
    }

    const body = await request.json()
    const {
      name, level, duration, intakeMonths, tuitionFeeLocal,
      tuitionFeeInternational, currency, eligibility, description,
      scholarshipAvailable, isActive,
    } = body

    const updateData: Record<string, unknown> = {}
    if (name !== undefined) updateData.name = name
    if (level !== undefined) updateData.level = level
    if (duration !== undefined) updateData.duration = duration
    if (intakeMonths !== undefined) updateData.intakeMonths = intakeMonths
    if (tuitionFeeLocal !== undefined) updateData.tuitionFeeLocal = tuitionFeeLocal
    if (tuitionFeeInternational !== undefined) updateData.tuitionFeeInternational = tuitionFeeInternational
    if (currency !== undefined) updateData.currency = currency
    if (eligibility !== undefined) updateData.eligibility = eligibility
    if (description !== undefined) updateData.description = description
    if (scholarshipAvailable !== undefined) updateData.scholarshipAvailable = scholarshipAvailable
    if (isActive !== undefined) updateData.isActive = isActive

    const course = await db.course.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({ data: course })
  } catch (error) {
    console.error('Update course error:', error)
    return NextResponse.json({ error: 'Failed to update course.' }, { status: 500 })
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

    const existing = await db.course.findUnique({
      where: { id },
      include: { _count: { select: { applications: true } } },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Course not found.' }, { status: 404 })
    }

    if (existing._count.applications > 0) {
      return NextResponse.json(
        { error: 'Cannot delete course with existing applications. Deactivate it instead.' },
        { status: 400 }
      )
    }

    await db.course.delete({ where: { id } })

    return NextResponse.json({ message: 'Course deleted successfully.' })
  } catch (error) {
    console.error('Delete course error:', error)
    return NextResponse.json({ error: 'Failed to delete course.' }, { status: 500 })
  }
}

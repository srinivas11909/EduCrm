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

    const application = await db.application.findUnique({
      where: { id },
      include: {
        student: {
          select: {
            id: true, firstName: true, lastName: true, email: true,
            phone: true, branchId: true,
          },
        },
        university: {
          select: {
            id: true, name: true, country: true, city: true,
            ranking: true, website: true, logo: true,
          },
        },
        course: { select: { id: true, name: true, level: true, duration: true } },
        applicationNotes: {
          orderBy: { createdAt: 'desc' },
        },
        commissions: {
          include: {
            university: { select: { name: true } },
          },
        },
      },
    })

    if (!application) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (application.student.branchId && application.student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    return NextResponse.json({ data: application })
  } catch (error) {
    console.error('Get application error:', error)
    return NextResponse.json({ error: 'Failed to fetch application.' }, { status: 500 })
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

    if (user.role === 'Viewer') {
      return NextResponse.json({ error: 'Viewers have read-only access.' }, { status: 403 })
    }

    const { id } = await params

    const existing = await db.application.findUnique({
      where: { id },
      include: { student: { select: { branchId: true } } },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (existing.student.branchId && existing.student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    const body = await request.json()
    const {
      stage, appliedDate, deadline, offerLetter,
      conditionalOfferNotes, unconditionalOfferNotes,
      visaAppliedDate, visaApprovedDate, enrolledDate,
      notes, status, courseId,
    } = body

    const updateData: Record<string, unknown> = {}
    if (stage !== undefined) updateData.stage = stage
    if (appliedDate !== undefined) updateData.appliedDate = appliedDate ? new Date(appliedDate) : null
    if (deadline !== undefined) updateData.deadline = deadline ? new Date(deadline) : null
    if (offerLetter !== undefined) updateData.offerLetter = offerLetter
    if (conditionalOfferNotes !== undefined) updateData.conditionalOfferNotes = conditionalOfferNotes
    if (unconditionalOfferNotes !== undefined) updateData.unconditionalOfferNotes = unconditionalOfferNotes
    if (visaAppliedDate !== undefined) updateData.visaAppliedDate = visaAppliedDate ? new Date(visaAppliedDate) : null
    if (visaApprovedDate !== undefined) updateData.visaApprovedDate = visaApprovedDate ? new Date(visaApprovedDate) : null
    if (enrolledDate !== undefined) updateData.enrolledDate = enrolledDate ? new Date(enrolledDate) : null
    if (notes !== undefined) updateData.notes = notes
    if (status !== undefined) updateData.status = status
    if (courseId !== undefined) updateData.courseId = courseId

    const application = await db.application.update({
      where: { id },
      data: updateData,
      include: {
        student: { select: { id: true, firstName: true, lastName: true } },
        university: { select: { id: true, name: true, country: true } },
        course: { select: { id: true, name: true, level: true } },
      },
    })

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        action: 'UPDATE',
        entityType: 'Application',
        entityId: id,
        oldValue: JSON.stringify({ stage: existing.stage, status: existing.status }),
        newValue: JSON.stringify({ stage: application.stage, status: application.status }),
      },
    })

    return NextResponse.json({ data: application })
  } catch (error) {
    console.error('Update application error:', error)
    return NextResponse.json({ error: 'Failed to update application.' }, { status: 500 })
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

    if (user.role === 'Viewer') {
      return NextResponse.json({ error: 'Viewers have read-only access.' }, { status: 403 })
    }

    const { id } = await params

    const existing = await db.application.findUnique({
      where: { id },
      include: { student: { select: { branchId: true } } },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (existing.student.branchId && existing.student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    await db.application.update({
      where: { id },
      data: { status: 'Withdrawn' },
    })

    return NextResponse.json({ message: 'Application withdrawn successfully.' })
  } catch (error) {
    console.error('Delete application error:', error)
    return NextResponse.json({ error: 'Failed to delete application.' }, { status: 500 })
  }
}

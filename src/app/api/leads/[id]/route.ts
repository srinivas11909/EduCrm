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

    const lead = await db.lead.findUnique({
      where: { id },
      include: {
        counselor: { select: { id: true, name: true, email: true } },
        branch: { select: { id: true, name: true } },
        communications: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        student: {
          select: { id: true, firstName: true, lastName: true },
        },
        _count: { select: { communications: true } },
      },
    })

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found.' }, { status: 404 })
    }

    // Branch scoping for non-admin
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (lead.branchId && lead.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    return NextResponse.json({ data: lead })
  } catch (error) {
    console.error('Get lead error:', error)
    return NextResponse.json({ error: 'Failed to fetch lead.' }, { status: 500 })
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
    const body = await request.json()

    const existing = await db.lead.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Lead not found.' }, { status: 404 })
    }

    // Branch scoping
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (existing.branchId && existing.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    const { status, notes, followUpDate, counselorId, firstName, lastName, email, phone, source, tags, droppedReason } = body

    const updateData: Record<string, unknown> = {}
    if (status !== undefined) updateData.status = status
    if (notes !== undefined) updateData.notes = notes
    if (followUpDate !== undefined) updateData.followUpDate = followUpDate ? new Date(followUpDate) : null
    if (counselorId !== undefined) updateData.counselorId = counselorId
    if (firstName !== undefined) updateData.firstName = firstName
    if (lastName !== undefined) updateData.lastName = lastName
    if (email !== undefined) updateData.email = email
    if (phone !== undefined) updateData.phone = phone
    if (source !== undefined) updateData.source = source
    if (tags !== undefined) updateData.tags = tags
    if (droppedReason !== undefined) updateData.droppedReason = droppedReason

    // Handle conversion
    if (status === 'Converted') {
      updateData.convertedAt = new Date()
    }

    // Handle dropped
    if (status === 'Dropped') {
      updateData.droppedReason = droppedReason || 'No reason provided'
    }

    const lead = await db.lead.update({
      where: { id },
      data: updateData,
      include: {
        counselor: { select: { id: true, name: true, email: true } },
        branch: { select: { id: true, name: true } },
      },
    })

    // Log audit
    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        action: 'UPDATE',
        entityType: 'Lead',
        entityId: id,
        oldValue: JSON.stringify({ status: existing.status }),
        newValue: JSON.stringify({ status: lead.status }),
        ipAddress: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || undefined,
      },
    })

    return NextResponse.json({ data: lead })
  } catch (error) {
    console.error('Update lead error:', error)
    return NextResponse.json({ error: 'Failed to update lead.' }, { status: 500 })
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

    const existing = await db.lead.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Lead not found.' }, { status: 404 })
    }

    // Branch scoping
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (existing.branchId && existing.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    // Soft delete - mark as dropped
    const lead = await db.lead.update({
      where: { id },
      data: {
        status: 'Dropped',
        droppedReason: 'Deleted via API',
      },
    })

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        action: 'DELETE',
        entityType: 'Lead',
        entityId: id,
        oldValue: JSON.stringify({ status: existing.status }),
        newValue: JSON.stringify({ status: 'Dropped' }),
      },
    })

    return NextResponse.json({ data: lead, message: 'Lead soft-deleted (marked as dropped).' })
  } catch (error) {
    console.error('Delete lead error:', error)
    return NextResponse.json({ error: 'Failed to delete lead.' }, { status: 500 })
  }
}

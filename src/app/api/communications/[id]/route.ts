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

    const communication = await db.communication.findUnique({
      where: { id },
      include: {
        counselor: { select: { id: true, name: true, email: true } },
        student: { select: { id: true, firstName: true, lastName: true, branchId: true } },
        lead: { select: { id: true, firstName: true, lastName: true, branchId: true } },
      },
    })

    if (!communication) {
      return NextResponse.json({ error: 'Communication not found.' }, { status: 404 })
    }

    return NextResponse.json({ data: communication })
  } catch (error) {
    console.error('Get communication error:', error)
    return NextResponse.json({ error: 'Failed to fetch communication.' }, { status: 500 })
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

    const existing = await db.communication.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Communication not found.' }, { status: 404 })
    }

    const body = await request.json()
    const { type, direction, subject, content, duration, scheduledAt, status } = body

    const updateData: Record<string, unknown> = {}
    if (type !== undefined) updateData.type = type
    if (direction !== undefined) updateData.direction = direction
    if (subject !== undefined) updateData.subject = subject
    if (content !== undefined) updateData.content = content
    if (duration !== undefined) updateData.duration = duration
    if (scheduledAt !== undefined) updateData.scheduledAt = scheduledAt ? new Date(scheduledAt) : null
    if (status !== undefined) updateData.status = status

    const communication = await db.communication.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({ data: communication })
  } catch (error) {
    console.error('Update communication error:', error)
    return NextResponse.json({ error: 'Failed to update communication.' }, { status: 500 })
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

    const existing = await db.communication.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Communication not found.' }, { status: 404 })
    }

    await db.communication.delete({ where: { id } })

    return NextResponse.json({ message: 'Communication deleted successfully.' })
  } catch (error) {
    console.error('Delete communication error:', error)
    return NextResponse.json({ error: 'Failed to delete communication.' }, { status: 500 })
  }
}

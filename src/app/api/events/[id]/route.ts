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

    const event = await db.event.findUnique({
      where: { id },
      include: {
        branch: { select: { id: true, name: true } },
        universities: {
          include: {
            university: { select: { id: true, name: true, country: true, logo: true } },
          },
        },
        registrations: {
          orderBy: { createdAt: 'desc' },
        },
        _count: { select: { registrations: true } },
      },
    })

    if (!event) {
      return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
    }

    return NextResponse.json({ data: event })
  } catch (error) {
    console.error('Get event error:', error)
    return NextResponse.json({ error: 'Failed to fetch event.' }, { status: 500 })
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

    const existing = await db.event.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
    }

    const body = await request.json()
    const {
      title, description, type, startDate, endDate, location,
      meetingLink, maxAttendees, status,
    } = body

    const updateData: Record<string, unknown> = {}
    if (title !== undefined) updateData.title = title
    if (description !== undefined) updateData.description = description
    if (type !== undefined) updateData.type = type
    if (startDate !== undefined) updateData.startDate = new Date(startDate)
    if (endDate !== undefined) updateData.endDate = endDate ? new Date(endDate) : null
    if (location !== undefined) updateData.location = location
    if (meetingLink !== undefined) updateData.meetingLink = meetingLink
    if (maxAttendees !== undefined) updateData.maxAttendees = maxAttendees
    if (status !== undefined) updateData.status = status

    const event = await db.event.update({
      where: { id },
      data: updateData,
      include: {
        branch: { select: { id: true, name: true } },
        _count: { select: { registrations: true } },
      },
    })

    return NextResponse.json({ data: event })
  } catch (error) {
    console.error('Update event error:', error)
    return NextResponse.json({ error: 'Failed to update event.' }, { status: 500 })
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

    const existing = await db.event.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
    }

    await db.event.delete({ where: { id } })

    return NextResponse.json({ message: 'Event deleted successfully.' })
  } catch (error) {
    console.error('Delete event error:', error)
    return NextResponse.json({ error: 'Failed to delete event.' }, { status: 500 })
  }
}

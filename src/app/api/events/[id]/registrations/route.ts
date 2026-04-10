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
      select: { id: true, maxAttendees },
    })

    if (!event) {
      return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
    }

    const registrations = await db.eventRegistration.findMany({
      where: { eventId: id },
      orderBy: { createdAt: 'desc' },
    })

    const attendedCount = registrations.filter((r) => r.attended).length

    return NextResponse.json({
      data: registrations,
      stats: {
        total: registrations.length,
        attended: attendedCount,
        maxAttendees: event.maxAttendees,
        spotsRemaining: event.maxAttendees ? event.maxAttendees - registrations.length : null,
      },
    })
  } catch (error) {
    console.error('Get event registrations error:', error)
    return NextResponse.json({ error: 'Failed to fetch registrations.' }, { status: 500 })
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

    const event = await db.event.findUnique({
      where: { id },
      include: { _count: { select: { registrations: true } } },
    })

    if (!event) {
      return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
    }

    // Check capacity
    if (event.maxAttendees && event._count.registrations >= event.maxAttendees) {
      return NextResponse.json({ error: 'Event is full.' }, { status: 400 })
    }

    const body = await request.json()
    const {
      firstName, lastName, email, phone, leadSource, notes, leadId,
    } = body

    if (!firstName || !lastName || !email || !phone) {
      return NextResponse.json(
        { error: 'First name, last name, email, and phone are required.' },
        { status: 400 }
      )
    }

    // Check for duplicate registration
    const existing = await db.eventRegistration.findUnique({
      where: { eventId_email: { eventId: id, email: email.toLowerCase() } },
    })

    if (existing) {
      return NextResponse.json(
        { error: 'This email is already registered for this event.' },
        { status: 409 }
      )
    }

    const registration = await db.eventRegistration.create({
      data: {
        eventId: id,
        firstName,
        lastName,
        email: email.toLowerCase(),
        phone,
        leadSource,
        notes,
        leadId,
      },
    })

    return NextResponse.json({ data: registration }, { status: 201 })
  } catch (error) {
    console.error('Register for event error:', error)
    return NextResponse.json({ error: 'Failed to register for event.' }, { status: 500 })
  }
}

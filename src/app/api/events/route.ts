import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')
    const status = searchParams.get('status')
    const branchId = searchParams.get('branchId')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = {}

    if (type) where.type = type
    if (status) where.status = status

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (user.branchId) where.branchId = user.branchId
    } else if (branchId) {
      where.branchId = branchId
    }

    const [events, total] = await Promise.all([
      db.event.findMany({
        where,
        include: {
          branch: { select: { id: true, name: true } },
          universities: {
            include: {
              university: { select: { id: true, name: true, country: true, logo: true } },
            },
          },
          _count: { select: { registrations: true } },
        },
        orderBy: { startDate: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.event.count({ where }),
    ])

    return NextResponse.json({ data: events, total, page, limit })
  } catch (error) {
    console.error('Get events error:', error)
    return NextResponse.json({ error: 'Failed to fetch events.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const body = await request.json()
    const {
      title, description, type, startDate, endDate, location,
      meetingLink, branchId, maxAttendees, universityIds,
    } = body

    if (!title || !type || !startDate) {
      return NextResponse.json(
        { error: 'Title, type, and start date are required.' },
        { status: 400 }
      )
    }

    const event = await db.event.create({
      data: {
        title,
        description,
        type,
        startDate: new Date(startDate),
        endDate: endDate ? new Date(endDate) : null,
        location,
        meetingLink,
        branchId: branchId || user.branchId,
        maxAttendees,
        createdBy: user.id,
        status: new Date(startDate) > new Date() ? 'Upcoming' : 'Completed',
      },
      include: {
        branch: { select: { id: true, name: true } },
        _count: { select: { registrations: true } },
      },
    })

    // Link universities if provided
    if (universityIds && Array.isArray(universityIds) && universityIds.length > 0) {
      await db.eventUniversity.createMany({
        data: universityIds.map((uniId: string) => ({
          eventId: event.id,
          universityId: uniId,
        })),
      })
    }

    return NextResponse.json({ data: event }, { status: 201 })
  } catch (error) {
    console.error('Create event error:', error)
    return NextResponse.json({ error: 'Failed to create event.' }, { status: 500 })
  }
}

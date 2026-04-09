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

    const event = await db.event.findUnique({ where: { id } })
    if (!event) {
      return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
    }

    const body = await request.json()
    const { registrations } = body

    if (!registrations || !Array.isArray(registrations)) {
      return NextResponse.json(
        { error: 'Registrations array is required with { id, attended } objects.' },
        { status: 400 }
      )
    }

    const updatedCount = await Promise.all(
      registrations.map(async (reg: { id: string; attended: boolean }) => {
        return db.eventRegistration.update({
          where: { id: reg.id },
          data: { attended: reg.attended },
        })
      })
    )

    return NextResponse.json({
      data: updatedCount,
      message: `Attendance marked for ${updatedCount.length} registrations.`,
    })
  } catch (error) {
    console.error('Mark attendance error:', error)
    return NextResponse.json({ error: 'Failed to mark attendance.' }, { status: 500 })
  }
}

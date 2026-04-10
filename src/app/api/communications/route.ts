import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get('studentId')
    const leadId = searchParams.get('leadId')
    const counselorId = searchParams.get('counselorId')
    const type = searchParams.get('type')
    const direction = searchParams.get('direction')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = {}

    if (studentId) where.studentId = studentId
    if (leadId) where.leadId = leadId
    if (type) where.type = type
    if (direction) where.direction = direction

    // Non-admin: only see own communications or from branch students
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      where.OR = [
        { counselorId: user.id },
        ...(user.branchId ? [{ student: { branchId: user.branchId } }] : []),
      ]
    } else if (counselorId) {
      where.counselorId = counselorId
    }

    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) (where.createdAt as Record<string, unknown>).gte = new Date(startDate)
      if (endDate) (where.createdAt as Record<string, unknown>).lte = new Date(endDate)
    }

    const [communications, total] = await Promise.all([
      db.communication.findMany({
        where,
        include: {
          counselor: { select: { id: true, name: true } },
          student: { select: { id: true, firstName: true, lastName: true } },
          lead: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.communication.count({ where }),
    ])

    return NextResponse.json({ data: communications, total, page, limit })
  } catch (error) {
    console.error('Get communications error:', error)
    return NextResponse.json({ error: 'Failed to fetch communications.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const body = await request.json()
    const {
      studentId, leadId, type, direction, subject, content,
      duration, scheduledAt, status,
    } = body

    if (!type || !content) {
      return NextResponse.json(
        { error: 'Communication type and content are required.' },
        { status: 400 }
      )
    }

    // Validate student or lead exists
    if (studentId) {
      const student = await db.student.findUnique({ where: { id: studentId } })
      if (!student) {
        return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
      }
    }

    if (leadId) {
      const lead = await db.lead.findUnique({ where: { id: leadId } })
      if (!lead) {
        return NextResponse.json({ error: 'Lead not found.' }, { status: 404 })
      }
    }

    const communication = await db.communication.create({
      data: {
        studentId: studentId || null,
        leadId: leadId || null,
        counselorId: user.id,
        type,
        direction: direction || 'Outbound',
        subject,
        content,
        duration,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
        status: status || 'Completed',
      },
      include: {
        counselor: { select: { id: true, name: true } },
        student: { select: { id: true, firstName: true, lastName: true } },
        lead: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return NextResponse.json({ data: communication }, { status: 201 })
  } catch (error) {
    console.error('Create communication error:', error)
    return NextResponse.json({ error: 'Failed to log communication.' }, { status: 500 })
  }
}

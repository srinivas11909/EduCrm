import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const search = searchParams.get('search')
    const status = searchParams.get('status')
    const counselorId = searchParams.get('counselorId')
    const branchId = searchParams.get('branchId')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = {}

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (user.branchId) where.branchId = user.branchId
    } else if (branchId) {
      where.branchId = branchId
    }

    if (status) where.status = status
    if (counselorId) where.counselorId = counselorId

    if (search) {
      where.OR = [
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
      ]
    }

    const [students, total] = await Promise.all([
      db.student.findMany({
        where,
        include: {
          branch: { select: { id: true, name: true } },
          lead: { select: { id: true } },
          _count: {
            select: {
              applications: true,
              documents: true,
              communications: true,
              payments: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.student.count({ where }),
    ])

    return NextResponse.json({ data: students, total, page, limit })
  } catch (error) {
    console.error('Get students error:', error)
    return NextResponse.json({ error: 'Failed to fetch students.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    if (user.role === 'Viewer') {
      return NextResponse.json({ error: 'Viewers have read-only access.' }, { status: 403 })
    }

    const body = await request.json()
    const {
      leadId,
      firstName,
      lastName,
      email,
      phone,
      secondaryPhone,
      dateOfBirth,
      gender,
      nationality,
      address,
      city,
      state,
      country,
      zipCode,
      passportNumber,
      passportExpiry,
      emergencyName,
      emergencyPhone,
      emergencyRelation,
      photo,
      branchId,
      preferredCountries,
      preferredCourses,
      budgetRange,
      counselorId,
    } = body

    if (!firstName || !lastName || !email || !phone) {
      return NextResponse.json(
        { error: 'First name, last name, email, and phone are required.' },
        { status: 400 }
      )
    }

    // Check for existing student email
    const existing = await db.student.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json({ error: 'A student with this email already exists.' }, { status: 409 })
    }

    // If created from lead, update lead status
    if (leadId) {
      await db.lead.update({
        where: { id: leadId },
        data: { status: 'Converted', convertedAt: new Date() },
      })
    }

    const student = await db.student.create({
      data: {
        leadId: leadId || null,
        firstName,
        lastName,
        email,
        phone,
        secondaryPhone,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        gender,
        nationality,
        address,
        city,
        state,
        country,
        zipCode,
        passportNumber,
        passportExpiry: passportExpiry ? new Date(passportExpiry) : null,
        emergencyName,
        emergencyPhone,
        emergencyRelation,
        photo,
        branchId: branchId || user.branchId,
        preferredCountries,
        preferredCourses,
        budgetRange,
        counselorId: counselorId || user.id,
        status: 'Active',
      },
      include: {
        branch: { select: { id: true, name: true } },
        lead: { select: { id: true } },
      },
    })

    return NextResponse.json({ data: student }, { status: 201 })
  } catch (error) {
    console.error('Create student error:', error)
    return NextResponse.json({ error: 'Failed to create student.' }, { status: 500 })
  }
}

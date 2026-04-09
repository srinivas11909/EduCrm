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

    const university = await db.university.findUnique({
      where: { id },
      select: { id: true, name: true },
    })

    if (!university) {
      return NextResponse.json({ error: 'University not found.' }, { status: 404 })
    }

    const { searchParams } = new URL(request.url)
    const level = searchParams.get('level')
    const isActive = searchParams.get('isActive')

    const where: Record<string, unknown> = { universityId: id }
    if (level) where.level = level
    if (isActive !== null && isActive !== undefined) {
      where.isActive = isActive === 'true'
    }

    const courses = await db.course.findMany({
      where,
      orderBy: { name: 'asc' },
    })

    return NextResponse.json({ data: courses })
  } catch (error) {
    console.error('Get courses error:', error)
    return NextResponse.json({ error: 'Failed to fetch courses.' }, { status: 500 })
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

    const university = await db.university.findUnique({ where: { id } })
    if (!university) {
      return NextResponse.json({ error: 'University not found.' }, { status: 404 })
    }

    const body = await request.json()
    const {
      name, level, duration, intakeMonths, tuitionFeeLocal,
      tuitionFeeInternational, currency, eligibility, description,
      scholarshipAvailable,
    } = body

    if (!name) {
      return NextResponse.json({ error: 'Course name is required.' }, { status: 400 })
    }

    const course = await db.course.create({
      data: {
        universityId: id,
        name, level, duration, intakeMonths,
        tuitionFeeLocal, tuitionFeeInternational,
        currency: currency || 'USD',
        eligibility, description,
        scholarshipAvailable: scholarshipAvailable || false,
      },
    })

    return NextResponse.json({ data: course }, { status: 201 })
  } catch (error) {
    console.error('Create course error:', error)
    return NextResponse.json({ error: 'Failed to create course.' }, { status: 500 })
  }
}

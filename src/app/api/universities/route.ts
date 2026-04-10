import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const country = searchParams.get('country')
    const partnershipStatus = searchParams.get('partnershipStatus')
    const search = searchParams.get('search')
    const isActive = searchParams.get('isActive')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = {}

    if (country) where.country = country
    if (partnershipStatus) where.partnershipStatus = partnershipStatus
    if (isActive !== null && isActive !== undefined) {
      where.isActive = isActive === 'true'
    }

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { city: { contains: search } },
        { contactPerson: { contains: search } },
      ]
    }

    const [universities, total] = await Promise.all([
      db.university.findMany({
        where,
        include: {
          _count: {
            select: {
              courses: true,
              applications: true,
              commissions: true,
            },
          },
        },
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.university.count({ where }),
    ])

    return NextResponse.json({ data: universities, total, page, limit })
  } catch (error) {
    console.error('Get universities error:', error)
    return NextResponse.json({ error: 'Failed to fetch universities.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      return NextResponse.json(
        { error: 'Only Admin or Senior Counselor can create universities.' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const {
      name, country, city, ranking, rankingSource, website,
      partnershipStatus, contactPerson, contactEmail, contactPhone,
      applicationPortal, requirements, commissionType, commissionValue,
      commissionTerms, notes, logo,
    } = body

    if (!name || !country) {
      return NextResponse.json(
        { error: 'University name and country are required.' },
        { status: 400 }
      )
    }

    const university = await db.university.create({
      data: {
        name, country, city, ranking, rankingSource, website,
        partnershipStatus: partnershipStatus || 'None',
        contactPerson, contactEmail, contactPhone,
        applicationPortal, requirements, commissionType, commissionValue,
        commissionTerms, notes, logo,
      },
    })

    return NextResponse.json({ data: university }, { status: 201 })
  } catch (error) {
    console.error('Create university error:', error)
    return NextResponse.json({ error: 'Failed to create university.' }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const universityId = searchParams.get('universityId')
    const studentId = searchParams.get('studentId')
    const status = searchParams.get('status')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = {}

    if (universityId) where.universityId = universityId
    if (studentId) where.studentId = studentId
    if (status) where.status = status

    if (startDate || endDate) {
      where.expectedDate = {}
      if (startDate) (where.expectedDate as Record<string, unknown>).gte = new Date(startDate)
      if (endDate) (where.expectedDate as Record<string, unknown>).lte = new Date(endDate)
    }

    const [commissions, total] = await Promise.all([
      db.commission.findMany({
        where,
        include: {
          university: { select: { id: true, name: true, country: true } },
          student: { select: { id: true, firstName: true, lastName: true } },
          application: {
            select: {
              id: true,
              stage: true,
              course: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.commission.count({ where }),
    ])

    return NextResponse.json({ data: commissions, total, page, limit })
  } catch (error) {
    console.error('Get commissions error:', error)
    return NextResponse.json({ error: 'Failed to fetch commissions.' }, { status: 500 })
  }
}

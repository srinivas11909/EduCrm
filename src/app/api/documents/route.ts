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
    const type = searchParams.get('type')
    const status = searchParams.get('status')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = {}

    if (studentId) where.studentId = studentId
    if (type) where.type = type
    if (status) where.status = status

    // Non-admin: only see documents from their branch students
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor' && user.branchId && !studentId) {
      where.student = { branchId: user.branchId }
    }

    const [documents, total] = await Promise.all([
      db.document.findMany({
        where,
        include: {
          student: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.document.count({ where }),
    ])

    return NextResponse.json({ data: documents, total, page, limit })
  } catch (error) {
    console.error('Get documents error:', error)
    return NextResponse.json({ error: 'Failed to fetch documents.' }, { status: 500 })
  }
}

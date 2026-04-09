import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)

    if (authResult instanceof NextResponse) {
      return authResult
    }

    const { user: authUser } = authResult

    const { searchParams } = new URL(request.url)
    const branchId = searchParams.get('branchId')
    const role = searchParams.get('role')
    const isActive = searchParams.get('isActive')
    const search = searchParams.get('search')

    // Build where clause
    const where: Record<string, unknown> = {}

    // Non-admin users can only see their own branch
    if (authUser.role !== 'Admin' && authUser.role !== 'Senior Counselor') {
      if (authUser.branchId) {
        where.branchId = authUser.branchId
      }
    } else if (branchId) {
      where.branchId = branchId
    }

    if (role) {
      where.role = role
    }

    if (isActive !== null && isActive !== undefined) {
      where.isActive = isActive === 'true'
    }

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
      ]
    }

    const counselors = await db.counselor.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        avatar: true,
        branchId: true,
        isActive: true,
        lastLogin: true,
        createdAt: true,
        branch: { select: { id: true, name: true } },
        _count: {
          select: {
            leads: true,
            assignedTasks: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ counselors, total: counselors.length })
  } catch (error) {
    console.error('Get counselors error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch counselors.' },
      { status: 500 }
    )
  }
}

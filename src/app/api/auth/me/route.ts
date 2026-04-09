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

    // Fetch the full user profile from DB (may have updated since token was issued)
    const counselor = await db.counselor.findUnique({
      where: { id: authUser.id },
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
            createdTasks: true,
            communications: true,
          },
        },
      },
    })

    if (!counselor) {
      return NextResponse.json(
        { error: 'User profile not found.' },
        { status: 404 }
      )
    }

    return NextResponse.json({ user: counselor })
  } catch (error) {
    console.error('Get current user error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch user profile.' },
      { status: 500 }
    )
  }
}

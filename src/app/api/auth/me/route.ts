import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'
import { hashPassword, comparePassword } from '@/lib/auth'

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

export async function PUT(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult

    const { user: authUser } = authResult
    const body = await request.json()

    // Currently only supports password change
    if (body.password) {
      if (body.password.length < 6) {
        return NextResponse.json(
          { error: 'Password must be at least 6 characters long.' },
          { status: 400 }
        )
      }

      // Fetch current password hash
      const counselor = await db.counselor.findUnique({
        where: { id: authUser.id },
        select: { password: true },
      })

      if (!counselor) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 })
      }

      // If currentPassword is provided, verify it
      if (body.currentPassword) {
        const isValid = await comparePassword(body.currentPassword, counselor.password)
        if (!isValid) {
          return NextResponse.json(
            { error: 'Current password is incorrect.' },
            { status: 400 }
          )
        }
      }

      const hashedPassword = await hashPassword(body.password)
      await db.counselor.update({
        where: { id: authUser.id },
        data: { password: hashedPassword },
      })

      return NextResponse.json({ message: 'Password changed successfully.' })
    }

    return NextResponse.json(
      { error: 'No valid fields to update. Supported: password.' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Update current user error:', error)
    return NextResponse.json(
      { error: 'Failed to update profile.' },
      { status: 500 }
    )
  }
}

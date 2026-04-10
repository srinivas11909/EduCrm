import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate, authorize } from '@/lib/auth-middleware'
import { hashPassword, ROLES } from '@/lib/auth'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)

    if (authResult instanceof NextResponse) {
      return authResult
    }

    const { user: authUser } = authResult
    const { id } = await params

    const isSelfUpdate = id === authUser.id

    // Non-admin users can only update their own profile (name and phone)
    if (!isSelfUpdate) {
      const roleCheck = authorize('Admin')(authUser)
      if (roleCheck) {
        return roleCheck
      }
    }

    const body = await request.json()
    const { name, email, password, role, phone, avatar, branchId, isActive } = body

    // Self-updates are restricted to name and phone only
    if (isSelfUpdate) {
      const restrictedFields = [email, password, role, avatar, branchId, isActive]
      const hasRestricted = restrictedFields.some((f) => f !== undefined && f !== null)
      if (hasRestricted) {
        return NextResponse.json(
          { error: 'You can only update your name and phone. Contact an admin to change other fields.' },
          { status: 403 }
        )
      }
    }

    // Check if counselor exists
    const existingCounselor = await db.counselor.findUnique({
      where: { id },
    })

    if (!existingCounselor) {
      return NextResponse.json(
        { error: 'Counselor not found.' },
        { status: 404 }
      )
    }

    // Build update data
    const updateData: Record<string, unknown> = {}

    if (name) updateData.name = name
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(email)) {
        return NextResponse.json(
          { error: 'Please provide a valid email address.' },
          { status: 400 }
        )
      }

      // Check if email is taken by another user
      const emailTaken = await db.counselor.findFirst({
        where: { email: email.toLowerCase(), id: { not: id } },
      })
      if (emailTaken) {
        return NextResponse.json(
          { error: 'This email is already in use by another counselor.' },
          { status: 409 }
        )
      }
      updateData.email = email.toLowerCase()
    }
    if (password) {
      if (password.length < 6) {
        return NextResponse.json(
          { error: 'Password must be at least 6 characters long.' },
          { status: 400 }
        )
      }
      updateData.password = await hashPassword(password)
    }
    if (role) {
      if (!ROLES.includes(role)) {
        return NextResponse.json(
          { error: `Invalid role. Must be one of: ${ROLES.join(', ')}.` },
          { status: 400 }
        )
      }
      updateData.role = role
    }
    if (phone !== undefined) updateData.phone = phone || null
    if (avatar !== undefined) updateData.avatar = avatar || null
    if (branchId !== undefined) {
      if (branchId) {
        const branch = await db.branch.findUnique({ where: { id: branchId } })
        if (!branch) {
          return NextResponse.json(
            { error: 'The specified branch does not exist.' },
            { status: 400 }
          )
        }
      }
      updateData.branchId = branchId || null
    }
    if (isActive !== undefined) updateData.isActive = isActive

    // Prevent self-deactivation
    if (id === authUser.id && isActive === false) {
      return NextResponse.json(
        { error: 'You cannot deactivate your own account.' },
        { status: 400 }
      )
    }

    // Update counselor
    const counselor = await db.counselor.update({
      where: { id },
      data: updateData,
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
        updatedAt: true,
        branch: { select: { id: true, name: true } },
      },
    })

    return NextResponse.json({
      counselor,
      message: `Counselor "${counselor.name}" has been updated successfully.`,
    })
  } catch (error) {
    console.error('Update counselor error:', error)
    return NextResponse.json(
      { error: 'Failed to update counselor.' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)

    if (authResult instanceof NextResponse) {
      return authResult
    }

    const { user: authUser } = authResult

    // Only Admin can delete counselors
    const roleCheck = authorize('Admin')(authUser)
    if (roleCheck) {
      return roleCheck
    }

    const { id } = await params

    // Prevent self-deletion
    if (id === authUser.id) {
      return NextResponse.json(
        { error: 'You cannot delete your own account.' },
        { status: 400 }
      )
    }

    // Check if counselor exists
    const existingCounselor = await db.counselor.findUnique({
      where: { id },
      include: {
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

    if (!existingCounselor) {
      return NextResponse.json(
        { error: 'Counselor not found.' },
        { status: 404 }
      )
    }

    // Check if counselor has related data
    const hasRelatedData =
      existingCounselor._count.leads > 0 ||
      existingCounselor._count.assignedTasks > 0 ||
      existingCounselor._count.createdTasks > 0 ||
      existingCounselor._count.communications > 0

    if (hasRelatedData) {
      // Soft delete by deactivating instead
      await db.counselor.update({
        where: { id },
        data: { isActive: false },
      })

      return NextResponse.json({
        message: `Counselor "${existingCounselor.name}" has been deactivated because they have related records. Use the update endpoint to reactivate if needed.`,
      })
    }

    // Hard delete
    await db.counselor.delete({ where: { id } })

    return NextResponse.json({
      message: `Counselor "${existingCounselor.name}" has been deleted permanently.`,
    })
  } catch (error) {
    console.error('Delete counselor error:', error)
    return NextResponse.json(
      { error: 'Failed to delete counselor.' },
      { status: 500 }
    )
  }
}

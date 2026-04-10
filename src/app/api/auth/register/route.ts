import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, ROLES } from '@/lib/auth'
import { authenticate, authorize } from '@/lib/auth-middleware'

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)

    // If authResult is a NextResponse, it's an error
    if (authResult instanceof NextResponse) {
      return authResult
    }

    const { user } = authResult

    // Check if user is admin
    const roleCheck = authorize('Admin')(user)
    if (roleCheck) {
      return roleCheck
    }

    const body = await request.json()
    const { name, email, password, role, phone, branchId } = body

    // Validate required fields
    if (!name || !email || !password || !role) {
      return NextResponse.json(
        { error: 'Name, email, password, and role are required.' },
        { status: 400 }
      )
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Please provide a valid email address.' },
        { status: 400 }
      )
    }

    // Validate role
    if (!ROLES.includes(role)) {
      return NextResponse.json(
        { error: `Invalid role. Must be one of: ${ROLES.join(', ')}.` },
        { status: 400 }
      )
    }

    // Validate password length
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long.' },
        { status: 400 }
      )
    }

    // Check if email already exists
    const existingCounselor = await db.counselor.findUnique({
      where: { email: email.toLowerCase() },
    })

    if (existingCounselor) {
      return NextResponse.json(
        { error: 'A counselor with this email already exists.' },
        { status: 409 }
      )
    }

    // Validate branchId if provided
    if (branchId) {
      const branch = await db.branch.findUnique({ where: { id: branchId } })
      if (!branch) {
        return NextResponse.json(
          { error: 'The specified branch does not exist.' },
          { status: 400 }
        )
      }
    }

    // Hash password
    const hashedPassword = await hashPassword(password)

    // Create counselor
    const counselor = await db.counselor.create({
      data: {
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
        role,
        phone: phone || null,
        branchId: branchId || null,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        avatar: true,
        branchId: true,
        isActive: true,
        createdAt: true,
        branch: { select: { id: true, name: true } },
      },
    })

    return NextResponse.json(
      {
        counselor,
        message: `Counselor "${name}" has been created successfully.`,
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Registration error:', error)
    return NextResponse.json(
      { error: 'An error occurred during registration. Please try again.' },
      { status: 500 }
    )
  }
}

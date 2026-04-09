import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { comparePassword, generateToken } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, password } = body

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      )
    }

    // Find counselor by email
    const counselor = await db.counselor.findUnique({
      where: { email: email.toLowerCase() },
      include: { branch: { select: { id: true, name: true } } },
    })

    if (!counselor) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      )
    }

    if (!counselor.isActive) {
      return NextResponse.json(
        { error: 'Your account has been deactivated. Contact an administrator.' },
        { status: 401 }
      )
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, counselor.password)
    if (!isPasswordValid) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      )
    }

    // Update last login
    await db.counselor.update({
      where: { id: counselor.id },
      data: { lastLogin: new Date() },
    })

    // Generate JWT token
    const token = generateToken({
      id: counselor.id,
      email: counselor.email,
      name: counselor.name,
      role: counselor.role,
      branchId: counselor.branchId,
    })

    // Create response with user data (exclude password)
    const response = NextResponse.json({
      token,
      user: {
        id: counselor.id,
        email: counselor.email,
        name: counselor.name,
        role: counselor.role,
        phone: counselor.phone,
        avatar: counselor.avatar,
        branchId: counselor.branchId,
        branch: counselor.branch,
      },
      message: 'Login successful.',
    })

    // Set cookie with token
    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    })

    return response
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'An error occurred during login. Please try again.' },
      { status: 500 }
    )
  }
}

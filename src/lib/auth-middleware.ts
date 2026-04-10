import { NextRequest, NextResponse } from 'next/server'
import { verifyToken, TokenPayload, ROLES, type Role } from './auth'
import { db } from './db'

export interface AuthUser {
  id: string
  email: string
  name: string
  role: string
  branchId: string | null
}

function extractTokenFromRequest(request: NextRequest): string | null {
  // First check Authorization header
  const authHeader = request.headers.get('authorization')
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.substring(7)
  }

  // Then check cookie
  const token = request.cookies.get('token')?.value
  return token || null
}

export async function authenticate(
  request: NextRequest
): Promise<{ user: AuthUser; response?: NextResponse } | NextResponse> {
  const token = extractTokenFromRequest(request)

  if (!token) {
    return NextResponse.json(
      { error: 'Authentication required. Please login.' },
      { status: 401 }
    )
  }

  const payload = verifyToken(token)
  if (!payload) {
    return NextResponse.json(
      { error: 'Invalid or expired token. Please login again.' },
      { status: 401 }
    )
  }

  // Verify user still exists and is active
  const counselor = await db.counselor.findUnique({
    where: { id: payload.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      branchId: true,
      isActive: true,
    },
  })

  if (!counselor || !counselor.isActive) {
    return NextResponse.json(
      { error: 'Account not found or has been deactivated.' },
      { status: 401 }
    )
  }

  const user: AuthUser = {
    id: counselor.id,
    email: counselor.email,
    name: counselor.name,
    role: counselor.role,
    branchId: counselor.branchId,
  }

  return { user }
}

export function authorize(...roles: Role[]) {
  return function checkRole(user: AuthUser): NextResponse | null {
    if (!roles.includes(user.role as Role)) {
      return NextResponse.json(
        {
          error: `Access denied. Required role: ${roles.join(' or ')}. Your role: ${user.role}.`,
        },
        { status: 403 }
      )
    }
    return null
  }
}

export function isAdmin(user: AuthUser): boolean {
  return user.role === 'Admin'
}

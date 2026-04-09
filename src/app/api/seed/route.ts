import { NextRequest, NextResponse } from 'next/server'
import { seedDatabase } from '@/lib/seed'
import { authenticate, authorize } from '@/lib/auth-middleware'

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const roleCheck = authorize('Admin')(user)
    if (roleCheck) return roleCheck

    const result = await seedDatabase()

    if (result.success) {
      return NextResponse.json(result, { status: 200 })
    } else {
      return NextResponse.json(result, { status: 500 })
    }
  } catch (error) {
    console.error('Seed API error:', error)
    return NextResponse.json(
      { success: false, message: 'Failed to run seed script.' },
      { status: 500 }
    )
  }
}

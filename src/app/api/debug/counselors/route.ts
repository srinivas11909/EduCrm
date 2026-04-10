import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const counselors = await db.counselor.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        isActive: true,
        createdAt: true,
      },
    })

    return NextResponse.json({
      count: counselors.length,
      counselors,
      message: counselors.length > 0 ? 'Database has counselors' : 'No counselors found - run npm run db:seed',
    })
  } catch (error) {
    console.error('Debug error:', error)
    return NextResponse.json(
      { error: String(error) },
      { status: 500 }
    )
  }
}

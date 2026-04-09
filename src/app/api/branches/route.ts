import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const branches = await db.branch.findMany({
      include: {
        _count: {
          select: {
            counselors: true,
            leads: true,
            students: true,
            events: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    })

    return NextResponse.json({ data: branches })
  } catch (error) {
    console.error('Get branches error:', error)
    return NextResponse.json({ error: 'Failed to fetch branches.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    if (user.role !== 'Admin') {
      return NextResponse.json({ error: 'Only Admin can create branches.' }, { status: 403 })
    }

    const body = await request.json()
    const { name, address, city, state, country, phone, email } = body

    if (!name) {
      return NextResponse.json({ error: 'Branch name is required.' }, { status: 400 })
    }

    const branch = await db.branch.create({
      data: {
        name,
        address,
        city,
        state,
        country: country || 'India',
        phone,
        email,
      },
    })

    return NextResponse.json({ data: branch }, { status: 201 })
  } catch (error) {
    console.error('Create branch error:', error)
    return NextResponse.json({ error: 'Failed to create branch.' }, { status: 500 })
  }
}

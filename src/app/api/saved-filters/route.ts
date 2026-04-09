import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const module_ = searchParams.get('module')

    const where: Record<string, unknown> = { userId: user.id }
    if (module_) where.module = module_

    const filters = await db.savedFilter.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ data: filters })
  } catch (error) {
    console.error('Get saved filters error:', error)
    return NextResponse.json({ error: 'Failed to fetch saved filters.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const body = await request.json()
    const { name, module: module_, filters } = body

    if (!name || !module_ || !filters) {
      return NextResponse.json(
        { error: 'Name, module, and filters are required.' },
        { status: 400 }
      )
    }

    const savedFilter = await db.savedFilter.create({
      data: {
        userId: user.id,
        name,
        module: module_,
        filters: typeof filters === 'string' ? filters : JSON.stringify(filters),
      },
    })

    return NextResponse.json({ data: savedFilter }, { status: 201 })
  } catch (error) {
    console.error('Create saved filter error:', error)
    return NextResponse.json({ error: 'Failed to create saved filter.' }, { status: 500 })
  }
}

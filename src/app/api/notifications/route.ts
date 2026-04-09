import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const type = searchParams.get('type')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = { userId: user.id }
    if (status) where.isRead = status === 'read'
    if (type) where.type = type

    const [notifications, total, unreadCount] = await Promise.all([
      db.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.notification.count({ where }),
      db.notification.count({
        where: { userId: user.id, isRead: false },
      }),
    ])

    return NextResponse.json({ data: notifications, total, page, limit, unreadCount })
  } catch (error) {
    console.error('Get notifications error:', error)
    return NextResponse.json({ error: 'Failed to fetch notifications.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const body = await request.json()
    const { title, message, type, link, userId: targetUserId } = body

    if (!title || !message) {
      return NextResponse.json(
        { error: 'Title and message are required.' },
        { status: 400 }
      )
    }

    // Only Admin can send notifications to other users
    const targetId = targetUserId || user.id
    if (targetUserId && targetUserId !== user.id && user.role !== 'Admin') {
      return NextResponse.json({ error: 'Only Admin can send notifications to others.' }, { status: 403 })
    }

    const notification = await db.notification.create({
      data: {
        userId: targetId,
        title,
        message,
        type: type || 'Info',
        link,
      },
    })

    return NextResponse.json({ data: notification }, { status: 201 })
  } catch (error) {
    console.error('Create notification error:', error)
    return NextResponse.json({ error: 'Failed to create notification.' }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const now = new Date()

    const where: Record<string, unknown> = {
      status: { notIn: ['Completed', 'Cancelled'] },
      dueDate: { lt: now },
    }

    // Non-admin: only see own overdue tasks
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      where.counselorId = user.id
    }

    const overdueTasks = await db.task.findMany({
      where,
      include: {
        student: { select: { id: true, firstName: true, lastName: true } },
        assignedTo: { select: { id: true, name: true } },
      },
      orderBy: [
        { priority: 'desc' },
        { dueDate: 'asc' },
      ],
    })

    // Auto-update task statuses to Overdue
    if (overdueTasks.length > 0) {
      const taskIds = overdueTasks.map((t) => t.id)
      await db.task.updateMany({
        where: { id: { in: taskIds }, status: 'Pending' },
        data: { status: 'Overdue' },
      })
    }

    return NextResponse.json({
      data: overdueTasks.map((t) => ({
        ...t,
        daysOverdue: t.dueDate
          ? Math.floor((now.getTime() - new Date(t.dueDate).getTime()) / (1000 * 60 * 60 * 24))
          : 0,
      })),
      count: overdueTasks.length,
    })
  } catch (error) {
    console.error('Get overdue tasks error:', error)
    return NextResponse.json({ error: 'Failed to fetch overdue tasks.' }, { status: 500 })
  }
}

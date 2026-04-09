import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get('studentId')
    const counselorId = searchParams.get('counselorId')
    const status = searchParams.get('status')
    const priority = searchParams.get('priority')
    const type = searchParams.get('type')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = {}

    if (studentId) where.studentId = studentId

    // Non-admin: only see own tasks or tasks for branch students
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      where.counselorId = user.id
    } else if (counselorId) {
      where.counselorId = counselorId
    }

    if (status) where.status = status
    if (priority) where.priority = priority
    if (type) where.type = type

    const [tasks, total] = await Promise.all([
      db.task.findMany({
        where,
        include: {
          student: { select: { id: true, firstName: true, lastName: true } },
          assignedTo: { select: { id: true, name: true } },
          creator: { select: { id: true, name: true } },
        },
        orderBy: [
          { priority: 'desc' },
          { dueDate: 'asc' },
          { createdAt: 'desc' },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.task.count({ where }),
    ])

    return NextResponse.json({ data: tasks, total, page, limit })
  } catch (error) {
    console.error('Get tasks error:', error)
    return NextResponse.json({ error: 'Failed to fetch tasks.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const body = await request.json()
    const {
      title, description, studentId, counselorId, priority,
      status, dueDate, type, isAutoCreated,
    } = body

    if (!title) {
      return NextResponse.json({ error: 'Task title is required.' }, { status: 400 })
    }

    // Validate student if provided
    if (studentId) {
      const student = await db.student.findUnique({ where: { id: studentId } })
      if (!student) {
        return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
      }
    }

    // Validate counselor
    const targetCounselorId = counselorId || user.id
    if (counselorId) {
      const counselor = await db.counselor.findUnique({ where: { id: counselorId } })
      if (!counselor) {
        return NextResponse.json({ error: 'Assigned counselor not found.' }, { status: 404 })
      }
    }

    const task = await db.task.create({
      data: {
        title,
        description,
        studentId: studentId || null,
        counselorId: targetCounselorId,
        createdBy: user.id,
        priority: priority || 'Medium',
        status: status || 'Pending',
        dueDate: dueDate ? new Date(dueDate) : null,
        type,
        isAutoCreated: isAutoCreated || false,
      },
      include: {
        student: { select: { id: true, firstName: true, lastName: true } },
        assignedTo: { select: { id: true, name: true } },
        creator: { select: { id: true, name: true } },
      },
    })

    // Create notification for assigned counselor
    if (targetCounselorId !== user.id) {
      await db.notification.create({
        data: {
          userId: targetCounselorId,
          title: 'New Task Assigned',
          message: `Task: "${title}" has been assigned to you.`,
          type: 'Task',
        },
      })
    }

    return NextResponse.json({ data: task }, { status: 201 })
  } catch (error) {
    console.error('Create task error:', error)
    return NextResponse.json({ error: 'Failed to create task.' }, { status: 500 })
  }
}

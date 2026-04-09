import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const task = await db.task.findUnique({
      where: { id },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true } },
      },
    })

    if (!task) {
      return NextResponse.json({ error: 'Task not found.' }, { status: 404 })
    }

    return NextResponse.json({ data: task })
  } catch (error) {
    console.error('Get task error:', error)
    return NextResponse.json({ error: 'Failed to fetch task.' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const existing = await db.task.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Task not found.' }, { status: 404 })
    }

    const body = await request.json()
    const {
      title, description, studentId, counselorId, priority,
      status, dueDate, type, escalated, escalatedTo,
    } = body

    const updateData: Record<string, unknown> = {}
    if (title !== undefined) updateData.title = title
    if (description !== undefined) updateData.description = description
    if (studentId !== undefined) updateData.studentId = studentId || null
    if (counselorId !== undefined) updateData.counselorId = counselorId
    if (priority !== undefined) updateData.priority = priority
    if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null
    if (type !== undefined) updateData.type = type
    if (escalated !== undefined) updateData.escalated = escalated
    if (escalatedTo !== undefined) updateData.escalatedTo = escalatedTo

    if (status !== undefined) {
      updateData.status = status
      if (status === 'Completed') {
        updateData.completedAt = new Date()
      }
    }

    const task = await db.task.update({
      where: { id },
      data: updateData,
      include: {
        student: { select: { id: true, firstName: true, lastName: true } },
        assignedTo: { select: { id: true, name: true } },
        creator: { select: { id: true, name: true } },
      },
    })

    return NextResponse.json({ data: task })
  } catch (error) {
    console.error('Update task error:', error)
    return NextResponse.json({ error: 'Failed to update task.' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const existing = await db.task.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Task not found.' }, { status: 404 })
    }

    await db.task.delete({ where: { id } })

    return NextResponse.json({ message: 'Task deleted successfully.' })
  } catch (error) {
    console.error('Delete task error:', error)
    return NextResponse.json({ error: 'Failed to delete task.' }, { status: 500 })
  }
}

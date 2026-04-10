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

    const application = await db.application.findUnique({
      where: { id },
      include: { student: { select: { branchId: true } } },
    })

    if (!application) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (application.student.branchId && application.student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    const notes = await db.applicationNote.findMany({
      where: { applicationId: id },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ data: notes })
  } catch (error) {
    console.error('Get application notes error:', error)
    return NextResponse.json({ error: 'Failed to fetch application notes.' }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const application = await db.application.findUnique({
      where: { id },
      include: { student: { select: { branchId: true } } },
    })

    if (!application) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (application.student.branchId && application.student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    const body = await request.json()
    const { content } = body

    if (!content) {
      return NextResponse.json({ error: 'Content is required.' }, { status: 400 })
    }

    const note = await db.applicationNote.create({
      data: {
        applicationId: id,
        content,
        addedBy: user.id,
      },
    })

    return NextResponse.json({ data: note }, { status: 201 })
  } catch (error) {
    console.error('Create application note error:', error)
    return NextResponse.json({ error: 'Failed to create application note.' }, { status: 500 })
  }
}

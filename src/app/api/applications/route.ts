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
    const universityId = searchParams.get('universityId')
    const stage = searchParams.get('stage')
    const status = searchParams.get('status')
    const search = searchParams.get('search')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = {}

    if (studentId) where.studentId = studentId
    if (universityId) where.universityId = universityId
    if (stage) where.stage = stage
    if (status) where.status = status

    if (search) {
      where.OR = [
        { student: { firstName: { contains: search } } },
        { student: { lastName: { contains: search } } },
        { university: { name: { contains: search } } },
      ]
    }

    // Non-admin: only see applications from their branch students
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor' && user.branchId && !studentId) {
      where.student = { branchId: user.branchId }
    }

    const [applications, total] = await Promise.all([
      db.application.findMany({
        where,
        include: {
          student: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          university: {
            select: { id: true, name: true, country: true, city: true, logo: true },
          },
          course: {
            select: { id: true, name: true, level: true },
          },
          _count: { select: { applicationNotes: true, commissions: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.application.count({ where }),
    ])

    return NextResponse.json({ data: applications, total, page, limit })
  } catch (error) {
    console.error('Get applications error:', error)
    return NextResponse.json({ error: 'Failed to fetch applications.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    if (user.role === 'Viewer') {
      return NextResponse.json({ error: 'Viewers have read-only access.' }, { status: 403 })
    }

    const body = await request.json()
    const {
      studentId,
      universityId,
      courseId,
      stage,
      appliedDate,
      deadline,
      notes,
    } = body

    if (!studentId || !universityId) {
      return NextResponse.json(
        { error: 'Student ID and University ID are required.' },
        { status: 400 }
      )
    }

    // Verify student exists (with branch access)
    const student = await db.student.findUnique({
      where: { id: studentId },
      select: { id: true, branchId: true },
    })
    if (!student) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (student.branchId && student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    const application = await db.application.create({
      data: {
        studentId,
        universityId,
        courseId,
        stage: stage || 'Shortlisting',
        appliedDate: appliedDate ? new Date(appliedDate) : null,
        deadline: deadline ? new Date(deadline) : null,
        notes,
        status: 'Active',
      },
      include: {
        student: { select: { id: true, firstName: true, lastName: true } },
        university: { select: { id: true, name: true, country: true } },
        course: { select: { id: true, name: true, level: true } },
      },
    })

    return NextResponse.json({ data: application }, { status: 201 })
  } catch (error) {
    console.error('Create application error:', error)
    return NextResponse.json({ error: 'Failed to create application.' }, { status: 500 })
  }
}

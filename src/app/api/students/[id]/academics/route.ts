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

    const student = await db.student.findUnique({
      where: { id },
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

    const academics = await db.academicHistory.findMany({
      where: { studentId: id },
      orderBy: { startDate: 'desc' },
    })

    return NextResponse.json({ data: academics })
  } catch (error) {
    console.error('Get academics error:', error)
    return NextResponse.json({ error: 'Failed to fetch academic history.' }, { status: 500 })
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

    const student = await db.student.findUnique({
      where: { id },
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

    const body = await request.json()
    const {
      level, institution, board, startDate, endDate,
      percentage, cgpa, backlogs, degree, major, transcript,
    } = body

    if (!level || !institution) {
      return NextResponse.json(
        { error: 'Level and institution are required.' },
        { status: 400 }
      )
    }

    const academic = await db.academicHistory.create({
      data: {
        studentId: id,
        level,
        institution,
        board,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        percentage,
        cgpa,
        backlogs: backlogs || 0,
        degree,
        major,
        transcript,
      },
    })

    return NextResponse.json({ data: academic }, { status: 201 })
  } catch (error) {
    console.error('Create academic record error:', error)
    return NextResponse.json({ error: 'Failed to create academic record.' }, { status: 500 })
  }
}

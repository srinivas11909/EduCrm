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

    const tests = await db.testScore.findMany({
      where: { studentId: id },
      orderBy: { testDate: 'desc' },
    })

    return NextResponse.json({ data: tests })
  } catch (error) {
    console.error('Get test scores error:', error)
    return NextResponse.json({ error: 'Failed to fetch test scores.' }, { status: 500 })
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
      testType, overallScore, readingScore, writingScore,
      listeningScore, speakingScore, quantitativeScore, verbalScore,
      testDate, expiryDate, certificate,
    } = body

    if (!testType) {
      return NextResponse.json({ error: 'Test type is required.' }, { status: 400 })
    }

    const test = await db.testScore.create({
      data: {
        studentId: id,
        testType,
        overallScore,
        readingScore,
        writingScore,
        listeningScore,
        speakingScore,
        quantitativeScore,
        verbalScore,
        testDate: testDate ? new Date(testDate) : null,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        certificate,
      },
    })

    return NextResponse.json({ data: test }, { status: 201 })
  } catch (error) {
    console.error('Create test score error:', error)
    return NextResponse.json({ error: 'Failed to create test score.' }, { status: 500 })
  }
}

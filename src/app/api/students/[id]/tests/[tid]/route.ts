import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; tid: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { tid } = await params

    const existing = await db.testScore.findUnique({ where: { id: tid } })
    if (!existing) {
      return NextResponse.json({ error: 'Test score not found.' }, { status: 404 })
    }

    const student = await db.student.findUnique({
      where: { id: existing.studentId },
      select: { branchId: true },
    })
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (student?.branchId && student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    const body = await request.json()
    const {
      testType, overallScore, readingScore, writingScore,
      listeningScore, speakingScore, quantitativeScore, verbalScore,
      testDate, expiryDate, certificate,
    } = body

    const updateData: Record<string, unknown> = {}
    if (testType !== undefined) updateData.testType = testType
    if (overallScore !== undefined) updateData.overallScore = overallScore
    if (readingScore !== undefined) updateData.readingScore = readingScore
    if (writingScore !== undefined) updateData.writingScore = writingScore
    if (listeningScore !== undefined) updateData.listeningScore = listeningScore
    if (speakingScore !== undefined) updateData.speakingScore = speakingScore
    if (quantitativeScore !== undefined) updateData.quantitativeScore = quantitativeScore
    if (verbalScore !== undefined) updateData.verbalScore = verbalScore
    if (testDate !== undefined) updateData.testDate = testDate ? new Date(testDate) : null
    if (expiryDate !== undefined) updateData.expiryDate = expiryDate ? new Date(expiryDate) : null
    if (certificate !== undefined) updateData.certificate = certificate

    const test = await db.testScore.update({
      where: { id: tid },
      data: updateData,
    })

    return NextResponse.json({ data: test })
  } catch (error) {
    console.error('Update test score error:', error)
    return NextResponse.json({ error: 'Failed to update test score.' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; tid: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { tid } = await params

    const existing = await db.testScore.findUnique({ where: { id: tid } })
    if (!existing) {
      return NextResponse.json({ error: 'Test score not found.' }, { status: 404 })
    }

    const student = await db.student.findUnique({
      where: { id: existing.studentId },
      select: { branchId: true },
    })
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (student?.branchId && student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    await db.testScore.delete({ where: { id: tid } })

    return NextResponse.json({ message: 'Test score deleted successfully.' })
  } catch (error) {
    console.error('Delete test score error:', error)
    return NextResponse.json({ error: 'Failed to delete test score.' }, { status: 500 })
  }
}

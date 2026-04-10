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

    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '50')

    // Fetch communications
    const communications = await db.communication.findMany({
      where: { studentId: id },
      include: {
        counselor: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    // Fetch documents
    const documents = await db.document.findMany({
      where: { studentId: id },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    // Fetch application updates
    const applications = await db.application.findMany({
      where: { studentId: id },
      include: {
        university: { select: { id: true, name: true } },
        course: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: limit,
    })

    // Fetch application notes
    const applicationNotes = await db.applicationNote.findMany({
      where: {
        application: { studentId: id },
      },
      include: {
        application: {
          select: {
            university: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    // Fetch payments
    const payments = await db.payment.findMany({
      where: { studentId: id },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    // Combine into a unified timeline
    const timeline = [
      ...communications.map((c) => ({
        id: c.id,
        type: 'communication',
        title: `${c.type} - ${c.direction}`,
        description: c.subject || c.content?.substring(0, 100),
        date: c.createdAt,
        metadata: {
          communicationType: c.type,
          direction: c.direction,
          counselorName: c.counselor.name,
          duration: c.duration,
        },
      })),
      ...documents.map((d) => ({
        id: d.id,
        type: 'document',
        title: `Document: ${d.name || d.type}`,
        description: `Status: ${d.status}${d.reviewNotes ? ` — ${d.reviewNotes}` : ''}`,
        date: d.createdAt,
        metadata: {
          documentType: d.type,
          status: d.status,
          version: d.version,
        },
      })),
      ...applications.map((a) => ({
        id: a.id,
        type: 'application',
        title: `Application to ${a.university.name}`,
        description: `Stage: ${a.stage}${a.course ? ` — ${a.course.name}` : ''}`,
        date: a.updatedAt,
        metadata: {
          stage: a.stage,
          universityName: a.university.name,
          courseName: a.course?.name,
          status: a.status,
        },
      })),
      ...applicationNotes.map((n) => ({
        id: n.id,
        type: 'application_note',
        title: `Note on ${n.application?.university?.name || 'Application'}`,
        description: n.content?.substring(0, 150),
        date: n.createdAt,
        metadata: {
          addedBy: n.addedBy,
        },
      })),
      ...payments.map((p) => ({
        id: p.id,
        type: 'payment',
        title: `Payment: ${p.type}`,
        description: `${p.currency} ${p.amount} — ${p.status}`,
        date: p.createdAt,
        metadata: {
          paymentType: p.type,
          amount: p.amount,
          currency: p.currency,
          status: p.status,
          invoiceNumber: p.invoiceNumber,
        },
      })),
    ]

    // Sort by date descending
    timeline.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

    return NextResponse.json({ data: timeline })
  } catch (error) {
    console.error('Get timeline error:', error)
    return NextResponse.json({ error: 'Failed to fetch timeline.' }, { status: 500 })
  }
}

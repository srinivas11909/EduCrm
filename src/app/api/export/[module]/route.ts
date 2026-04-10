import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ module: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { module: moduleName } = await params

    const { searchParams } = new URL(request.url)
    const format = searchParams.get('format') || 'json'

    let data: unknown[] = []

    switch (moduleName) {
      case 'leads': {
        const where: Record<string, unknown> = {}
        if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
          if (user.branchId) where.branchId = user.branchId
        }
        data = await db.lead.findMany({
          where,
          include: {
            counselor: { select: { name: true } },
            branch: { select: { name: true } },
          },
          orderBy: { createdAt: 'desc' },
        })
        break
      }
      case 'students': {
        const where: Record<string, unknown> = {}
        if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
          if (user.branchId) where.branchId = user.branchId
        }
        data = await db.student.findMany({
          where,
          include: {
            branch: { select: { name: true } },
          },
          orderBy: { createdAt: 'desc' },
        })
        break
      }
      case 'applications': {
        data = await db.application.findMany({
          include: {
            student: { select: { firstName: true, lastName: true, email: true } },
            university: { select: { name: true, country: true } },
            course: { select: { name: true } },
          },
          orderBy: { createdAt: 'desc' },
        })
        break
      }
      case 'universities': {
        data = await db.university.findMany({
          orderBy: { name: 'asc' },
        })
        break
      }
      case 'payments': {
        data = await db.payment.findMany({
          include: {
            student: { select: { firstName: true, lastName: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
        })
        break
      }
      case 'commissions': {
        data = await db.commission.findMany({
          include: {
            university: { select: { name: true } },
            student: { select: { firstName: true, lastName: true } },
          },
          orderBy: { createdAt: 'desc' },
        })
        break
      }
      case 'tasks': {
        const where: Record<string, unknown> = {}
        if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
          where.counselorId = user.id
        }
        data = await db.task.findMany({
          where,
          include: {
            assignedTo: { select: { name: true } },
            student: { select: { firstName: true, lastName: true } },
          },
          orderBy: { createdAt: 'desc' },
        })
        break
      }
      case 'communications': {
        const where: Record<string, unknown> = {}
        if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
          where.counselorId = user.id
        }
        data = await db.communication.findMany({
          where,
          include: {
            counselor: { select: { name: true } },
            student: { select: { firstName: true, lastName: true } },
          },
          orderBy: { createdAt: 'desc' },
        })
        break
      }
      case 'events': {
        data = await db.event.findMany({
          include: {
            _count: { select: { registrations: true } },
          },
          orderBy: { startDate: 'desc' },
        })
        break
      }
      default:
        return NextResponse.json({ error: `Unknown module: ${moduleName}` }, { status: 400 })
    }

    return NextResponse.json({
      data,
      module: moduleName,
      format,
      exportDate: new Date().toISOString(),
      totalRecords: data.length,
    })
  } catch (error) {
    console.error('Export data error:', error)
    return NextResponse.json({ error: 'Failed to export data.' }, { status: 500 })
  }
}

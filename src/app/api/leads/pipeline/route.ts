import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const where: Record<string, unknown> = {}

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (user.branchId) where.branchId = user.branchId
    }

    const statuses = ['New', 'Contacted', 'Follow-up', 'Interested', 'Not Interested', 'Converted', 'Dropped']

    const pipeline = await Promise.all(
      statuses.map(async (status) => {
        const count = await db.lead.count({
          where: { ...where, status },
        })
        return { status, count }
      })
    )

    const totalLeads = pipeline.reduce((sum, s) => sum + s.count, 0)

    // Also get counselor distribution
    const counselorPipeline = await db.counselor.findMany({
      where: {
        isActive: true,
        role: { in: ['Admin', 'Senior Counselor', 'Counselor'] },
        ...(user.role !== 'Admin' && user.role !== 'Senior Counselor' && user.branchId
          ? { branchId: user.branchId }
          : {}),
      },
      select: {
        id: true,
        name: true,
        leads: {
          select: { status: true },
        },
      },
    })

    const counselorStats = counselorPipeline.map((c) => {
      const byStatus: Record<string, number> = {}
      statuses.forEach((s) => (byStatus[s] = 0))
      c.leads.forEach((l) => {
        byStatus[l.status] = (byStatus[l.status] || 0) + 1
      })
      return {
        counselorId: c.id,
        counselorName: c.name,
        totalLeads: c.leads.length,
        byStatus,
      }
    })

    return NextResponse.json({
      data: {
        pipeline,
        totalLeads,
        counselorStats,
      },
    })
  } catch (error) {
    console.error('Get pipeline error:', error)
    return NextResponse.json({ error: 'Failed to fetch pipeline data.' }, { status: 500 })
  }
}

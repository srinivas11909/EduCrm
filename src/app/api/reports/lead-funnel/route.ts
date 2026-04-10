import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')

    const dateFilter: Record<string, unknown> = {}
    if (startDate) dateFilter.gte = new Date(startDate)
    if (endDate) dateFilter.lte = new Date(endDate)

    // Role-based branch filtering
    const isManager = user.role === 'Admin' || user.role === 'Senior Counselor'
    const branchFilter = (!isManager && user.branchId) ? { branchId: user.branchId } : {}

    // Funnel: count leads by status
    const funnelData = await db.lead.groupBy({
      by: ['status'],
      _count: true,
      where: Object.keys(dateFilter).length > 0
        ? { createdAt: dateFilter, ...branchFilter }
        : Object.keys(branchFilter).length > 0 ? branchFilter : undefined,
      orderBy: { _count: { id: 'desc' } },
    })

    // Source distribution
    const sourceData = await db.lead.groupBy({
      by: ['source'],
      _count: true,
      where: Object.keys(branchFilter).length > 0 ? branchFilter : undefined,
    })

    // Conversion rate: leads converted to students
    const totalLeads = await db.lead.count({
      where: Object.keys(dateFilter).length > 0
        ? { createdAt: dateFilter, ...branchFilter }
        : Object.keys(branchFilter).length > 0 ? branchFilter : undefined,
    })

    const convertedLeads = await db.lead.count({
      where: {
        status: 'Converted',
        ...(Object.keys(dateFilter).length > 0 ? { convertedAt: dateFilter } : {}),
        ...branchFilter,
      },
    })

    const totalStudents = await db.student.count({
      where: Object.keys(branchFilter).length > 0 ? branchFilter : undefined,
    })

    // Leads by month (last 6 months)
    const sixMonthsAgo = new Date()
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)

    const monthlyLeads = await db.lead.groupBy({
      by: ['createdAt'],
      where: { createdAt: { gte: sixMonthsAgo }, ...branchFilter },
      _count: true,
      orderBy: { createdAt: 'asc' },
    })

    // Group by month
    const leadsByMonth: { month: string; count: number }[] = []
    const monthMap = new Map<string, number>()
    for (const l of monthlyLeads) {
      const key = `${l.createdAt.getFullYear()}-${String(l.createdAt.getMonth() + 1).padStart(2, '0')}`
      monthMap.set(key, (monthMap.get(key) || 0) + l._count)
    }
    for (const [month, count] of monthMap) {
      leadsByMonth.push({ month, count })
    }

    return NextResponse.json({
      data: {
        funnel: funnelData.map((f) => ({
          status: f.status,
          count: f._count,
          percentage: totalLeads > 0 ? ((f._count / totalLeads) * 100).toFixed(1) : '0',
        })),
        sources: sourceData.map((s) => ({
          source: s.source,
          count: s._count,
          percentage: totalLeads > 0 ? ((s._count / totalLeads) * 100).toFixed(1) : '0',
        })),
        conversionRate: totalLeads > 0
          ? ((convertedLeads / totalLeads) * 100).toFixed(1)
          : '0',
        totalLeads,
        convertedLeads,
        totalStudents,
        leadsByMonth,
      },
    })
  } catch (error) {
    console.error('Get lead funnel error:', error)
    return NextResponse.json({ error: 'Failed to fetch lead funnel data.' }, { status: 500 })
  }
}

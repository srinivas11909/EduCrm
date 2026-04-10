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

    // Role-based filtering: non-managers only see their own performance
    const isManager = user.role === 'Admin' || user.role === 'Senior Counselor'
    const counselorFilter = isManager ? {} : { id: user.id }
    const branchFilter = (!isManager && user.branchId) ? { branchId: user.branchId } : {}

    const counselors = await db.counselor.findMany({
      where: {
        isActive: true,
        role: { in: ['Admin', 'Senior Counselor', 'Counselor'] },
        ...counselorFilter,
      },
      select: {
        id: true,
        name: true,
        role: true,
        branch: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    })

    const performanceData = await Promise.all(
      counselors.map(async (counselor) => {
        const leadWhere = {
          counselorId: counselor.id,
          ...(Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {}),
        }

        const [totalLeads, convertedLeads, droppedLeads, activeLeads] = await Promise.all([
          db.lead.count({ where: leadWhere }),
          db.lead.count({ where: { ...leadWhere, status: 'Converted' } }),
          db.lead.count({ where: { ...leadWhere, status: 'Dropped' } }),
          db.lead.count({ where: { ...leadWhere, status: { notIn: ['Converted', 'Dropped'] } } }),
        ])

        const totalCommunications = await db.communication.count({
          where: { counselorId: counselor.id },
        })

        const completedTasks = await db.task.count({
          where: { counselorId: counselor.id, status: 'Completed' },
        })

        const pendingTasks = await db.task.count({
          where: {
            counselorId: counselor.id,
            status: { notIn: ['Completed', 'Cancelled'] },
          },
        })

        const overdueTasks = await db.task.count({
          where: {
            counselorId: counselor.id,
            status: 'Overdue',
          },
        })

        const applicationsCount = await db.application.count({
          where: {
            student: { counselorId: counselor.id },
            ...(Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {}),
          },
        })

        const enrolledCount = await db.application.count({
          where: {
            student: { counselorId: counselor.id },
            stage: 'Enrolled',
          },
        })

        return {
          counselorId: counselor.id,
          counselorName: counselor.name,
          role: counselor.role,
          branch: counselor.branch?.name || 'Unassigned',
          stats: {
            totalLeads,
            convertedLeads,
            droppedLeads,
            activeLeads,
            conversionRate: totalLeads > 0 ? ((convertedLeads / totalLeads) * 100).toFixed(1) : '0',
            totalCommunications,
            completedTasks,
            pendingTasks,
            overdueTasks,
            applicationsCount,
            enrolledCount,
          },
        }
      })
    )

    // Sort by conversion rate descending
    performanceData.sort((a, b) =>
      parseFloat(b.stats.conversionRate as string) - parseFloat(a.stats.conversionRate as string)
    )

    return NextResponse.json({ data: performanceData })
  } catch (error) {
    console.error('Get counselor performance error:', error)
    return NextResponse.json({ error: 'Failed to fetch counselor performance data.' }, { status: 500 })
  }
}

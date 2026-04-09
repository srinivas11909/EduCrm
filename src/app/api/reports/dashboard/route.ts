import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0)

    // Total counts
    const [
      totalLeads,
      totalStudents,
      totalApplications,
      totalUniversities,
      totalEvents,
      totalCounselors,
      activeCounselors,
    ] = await Promise.all([
      db.lead.count(),
      db.student.count(),
      db.application.count(),
      db.university.count({ where: { isActive: true } }),
      db.event.count(),
      db.counselor.count(),
      db.counselor.count({ where: { isActive: true } }),
    ])

    // This month's leads
    const thisMonthLeads = await db.lead.count({
      where: { createdAt: { gte: startOfMonth } },
    })

    // Last month's leads (for growth calculation)
    const lastMonthLeads = await db.lead.count({
      where: { createdAt: { gte: startOfLastMonth, lte: endOfLastMonth } },
    })

    // This month's students
    const thisMonthStudents = await db.student.count({
      where: { createdAt: { gte: startOfMonth } },
    })

    // Active applications by stage
    const activeApplications = await db.application.groupBy({
      by: ['stage'],
      _count: true,
      where: { status: 'Active' },
    })

    // Lead status breakdown
    const leadStatusBreakdown = await db.lead.groupBy({
      by: ['status'],
      _count: true,
    })

    // Revenue this month
    const thisMonthRevenue = await db.payment.aggregate({
      _sum: { paidAmount: true },
      where: {
        status: 'Paid',
        paidDate: { gte: startOfMonth },
      },
    })

    const totalRevenue = await db.payment.aggregate({
      _sum: { paidAmount: true },
      where: { status: 'Paid' },
    })

    // Commission summary
    const commissionSummary = await db.commission.aggregate({
      _sum: { expectedAmount: true, receivedAmount: true },
    })

    // Pending tasks
    const pendingTasks = await db.task.count({
      where: { status: { notIn: ['Completed', 'Cancelled'] } },
    })

    // Overdue tasks
    const overdueTasks = await db.task.count({
      where: { status: 'Overdue' },
    })

    // Upcoming events
    const upcomingEvents = await db.event.count({
      where: { status: 'Upcoming', startDate: { gte: now } },
    })

    // Recent conversions (last 7 days)
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
    const recentConversions = await db.lead.count({
      where: { status: 'Converted', convertedAt: { gte: sevenDaysAgo } },
    })

    // Unread notifications for current user
    const unreadNotifications = await db.notification.count({
      where: { userId: user.id, isRead: false },
    })

    // Pipeline summary
    const pipelineStages = ['New', 'Contacted', 'Follow-up', 'Interested', 'Not Interested', 'Converted', 'Dropped']
    const pipeline = await Promise.all(
      pipelineStages.map(async (status) => ({
        status,
        count: await db.lead.count({ where: { status } }),
      }))
    )

    return NextResponse.json({
      data: {
        leads: {
          total: totalLeads,
          thisMonth: thisMonthLeads,
          lastMonth: lastMonthLeads,
          growth: lastMonthLeads > 0
            ? (((thisMonthLeads - lastMonthLeads) / lastMonthLeads) * 100).toFixed(1)
            : '0',
          statusBreakdown: leadStatusBreakdown,
          pipeline,
        },
        students: {
          total: totalStudents,
          thisMonth: thisMonthStudents,
        },
        applications: {
          total: totalApplications,
          activeByStage: activeApplications,
        },
        universities: {
          total: totalUniversities,
        },
        events: {
          total: totalEvents,
          upcoming: upcomingEvents,
        },
        team: {
          total: totalCounselors,
          active: activeCounselors,
        },
        revenue: {
          thisMonth: thisMonthRevenue._sum.paidAmount || 0,
          total: totalRevenue._sum.paidAmount || 0,
          commissionsExpected: commissionSummary._sum.expectedAmount || 0,
          commissionsReceived: commissionSummary._sum.receivedAmount || 0,
        },
        tasks: {
          pending: pendingTasks,
          overdue: overdueTasks,
        },
        recentConversions,
        unreadNotifications,
      },
    })
  } catch (error) {
    console.error('Get dashboard error:', error)
    return NextResponse.json({ error: 'Failed to fetch dashboard data.' }, { status: 500 })
  }
}

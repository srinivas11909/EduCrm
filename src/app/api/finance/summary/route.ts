import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    // Role-based access: Admin/Senior Counselor and Finance can see financials
    const allowedRoles = ['Admin', 'Senior Counselor', 'Finance']
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { error: 'Access denied. Financial data is restricted to Admin, Senior Counselor, and Finance roles.' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')

    const dateFilter: Record<string, unknown> = {}
    if (startDate) dateFilter.gte = new Date(startDate)
    if (endDate) dateFilter.lte = new Date(endDate)

    const paymentWhere: Record<string, unknown> = {}
    const commissionWhere: Record<string, unknown> = {}

    if (Object.keys(dateFilter).length > 0) {
      paymentWhere.paidDate = dateFilter
      commissionWhere.receivedDate = dateFilter
    }

    // Payment summary
    const paymentAggregations = await db.payment.aggregate({
      _sum: { amount: true, paidAmount: true },
      _count: true,
      where: paymentWhere,
    })

    const paymentByStatus = await db.payment.groupBy({
      by: ['status'],
      _sum: { amount: true, paidAmount: true },
      _count: true,
      where: paymentWhere,
    })

    const paymentByType = await db.payment.groupBy({
      by: ['type'],
      _sum: { amount: true, paidAmount: true },
      _count: true,
      where: paymentWhere,
    })

    // Commission summary
    const commissionAggregations = await db.commission.aggregate({
      _sum: { expectedAmount: true, receivedAmount: true },
      _count: true,
      where: commissionWhere,
    })

    const commissionByStatus = await db.commission.groupBy({
      by: ['status'],
      _sum: { expectedAmount: true, receivedAmount: true },
      _count: true,
      where: commissionWhere,
    })

    // Outstanding payments
    const outstandingPayments = await db.payment.findMany({
      where: {
        status: { in: ['Pending', 'Overdue'] },
        dueDate: { lte: new Date() },
      },
      select: {
        id: true,
        amount: true,
        dueDate: true,
        student: { select: { firstName: true, lastName: true } },
      },
      orderBy: { dueDate: 'asc' },
      take: 10,
    })

    // Monthly revenue trend (last 12 months)
    const twelveMonthsAgo = new Date()
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12)

    const monthlyPayments = await db.payment.groupBy({
      by: ['paidDate'],
      where: {
        status: 'Paid',
        paidDate: { gte: twelveMonthsAgo },
      },
      _sum: { paidAmount: true },
      orderBy: { paidDate: 'asc' },
    })

    // Group by month
    const monthlyRevenue: { month: string; revenue: number }[] = []
    const monthMap = new Map<string, number>()
    for (const p of monthlyPayments) {
      if (p.paidDate) {
        const key = `${p.paidDate.getFullYear()}-${String(p.paidDate.getMonth() + 1).padStart(2, '0')}`
        monthMap.set(key, (monthMap.get(key) || 0) + (p._sum.paidAmount || 0))
      }
    }
    for (const [month, revenue] of monthMap) {
      monthlyRevenue.push({ month, revenue })
    }

    return NextResponse.json({
      data: {
        payments: {
          totalAmount: paymentAggregations._sum.amount || 0,
          totalPaid: paymentAggregations._sum.paidAmount || 0,
          totalOutstanding: (paymentAggregations._sum.amount || 0) - (paymentAggregations._sum.paidAmount || 0),
          totalCount: paymentAggregations._count,
          byStatus: paymentByStatus.map((s) => ({
            status: s.status,
            amount: s._sum.amount || 0,
            paid: s._sum.paidAmount || 0,
            count: s._count,
          })),
          byType: paymentByType.map((t) => ({
            type: t.type,
            amount: t._sum.amount || 0,
            paid: t._sum.paidAmount || 0,
            count: t._count,
          })),
        },
        commissions: {
          totalExpected: commissionAggregations._sum.expectedAmount || 0,
          totalReceived: commissionAggregations._sum.receivedAmount || 0,
          totalPending: (commissionAggregations._sum.expectedAmount || 0) - (commissionAggregations._sum.receivedAmount || 0),
          totalCount: commissionAggregations._count,
          byStatus: commissionByStatus.map((s) => ({
            status: s.status,
            expected: s._sum.expectedAmount || 0,
            received: s._sum.receivedAmount || 0,
            count: s._count,
          })),
        },
        outstandingPayments,
        monthlyRevenue,
      },
    })
  } catch (error) {
    console.error('Get finance summary error:', error)
    return NextResponse.json({ error: 'Failed to fetch finance summary.' }, { status: 500 })
  }
}

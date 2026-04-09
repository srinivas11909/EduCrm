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
    const period = searchParams.get('period') || 'monthly'

    // Role-based branch filtering
    const isManager = user.role === 'Admin' || user.role === 'Senior Counselor'
    const branchFilter = (!isManager && user.branchId) ? { student: { branchId: user.branchId } } : {}

    // Revenue from payments
    const paymentDateFilter: Record<string, unknown> = {
      status: 'Paid',
      ...branchFilter,
    }
    if (startDate || endDate) {
      const dateFilter: Record<string, unknown> = {}
      if (startDate) dateFilter.gte = new Date(startDate)
      if (endDate) dateFilter.lte = new Date(endDate)
      paymentDateFilter.paidDate = dateFilter
    }

    const paymentRevenue = await db.payment.aggregate({
      _sum: { paidAmount: true },
      _count: true,
      where: paymentDateFilter,
    })

    // Revenue from commissions
    const commissionDateFilter: Record<string, unknown> = { ...branchFilter }
    if (startDate || endDate) {
      const dateFilter: Record<string, unknown> = {}
      if (startDate) dateFilter.gte = new Date(startDate)
      if (endDate) dateFilter.lte = new Date(endDate)
      commissionDateFilter.receivedDate = dateFilter
    }

    const commissionRevenue = await db.commission.aggregate({
      _sum: { receivedAmount: true, expectedAmount: true },
      _count: true,
      where: commissionDateFilter,
    })

    // Revenue by payment type
    const revenueByType = await db.payment.groupBy({
      by: ['type'],
      _sum: { paidAmount: true },
      where: paymentDateFilter,
    })

    // Revenue by month (last 12 months)
    const twelveMonthsAgo = new Date()
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12)

    const monthlyPayments = await db.payment.groupBy({
      by: ['paidDate'],
      where: {
        status: 'Paid',
        paidDate: { gte: twelveMonthsAgo },
        ...branchFilter,
      },
      _sum: { paidAmount: true },
      orderBy: { paidDate: 'asc' },
    })

    const monthlyCommissions = await db.commission.groupBy({
      by: ['receivedDate'],
      where: {
        receivedDate: { gte: twelveMonthsAgo },
        ...branchFilter,
      },
      _sum: { receivedAmount: true },
      orderBy: { receivedDate: 'asc' },
    })

    // Group by month
    const monthlyRevenue: { month: string; payments: number; commissions: number }[] = []
    const paymentMap = new Map<string, number>()
    const commissionMap = new Map<string, number>()

    for (const p of monthlyPayments) {
      if (p.paidDate) {
        const key = `${p.paidDate.getFullYear()}-${String(p.paidDate.getMonth() + 1).padStart(2, '0')}`
        paymentMap.set(key, (paymentMap.get(key) || 0) + (p._sum.paidAmount || 0))
      }
    }

    for (const c of monthlyCommissions) {
      if (c.receivedDate) {
        const key = `${c.receivedDate.getFullYear()}-${String(c.receivedDate.getMonth() + 1).padStart(2, '0')}`
        commissionMap.set(key, (commissionMap.get(key) || 0) + (c._sum.receivedAmount || 0))
      }
    }

    const allMonths = new Set([...paymentMap.keys(), ...commissionMap.keys()])
    for (const month of [...allMonths].sort()) {
      monthlyRevenue.push({
        month,
        payments: paymentMap.get(month) || 0,
        commissions: commissionMap.get(month) || 0,
      })
    }

    // Revenue by counselor
    const revenueByCounselor = await db.payment.groupBy({
      by: ['createdBy'],
      _sum: { paidAmount: true },
      where: paymentDateFilter,
    })

    const counselorIds = [...new Set(revenueByCounselor.map((r) => r.createdBy))].filter(Boolean)
    const counselors = await db.counselor.findMany({
      where: { id: { in: counselorIds } },
      select: { id: true, name: true },
    })

    const revenueByCounselorData = revenueByCounselor.map((r) => ({
      counselorId: r.createdBy,
      counselorName: counselors.find((c) => c.id === r.createdBy)?.name || 'Unknown',
      revenue: r._sum.paidAmount || 0,
    })).sort((a, b) => b.revenue - a.revenue)

    return NextResponse.json({
      data: {
        totalPaymentRevenue: paymentRevenue._sum.paidAmount || 0,
        totalCommissionRevenue: commissionRevenue._sum.receivedAmount || 0,
        totalRevenue: (paymentRevenue._sum.paidAmount || 0) + (commissionRevenue._sum.receivedAmount || 0),
        expectedCommissions: commissionRevenue._sum.expectedAmount || 0,
        pendingCommissions: (commissionRevenue._sum.expectedAmount || 0) - (commissionRevenue._sum.receivedAmount || 0),
        totalTransactions: paymentRevenue._count,
        revenueByType: revenueByType.map((r) => ({
          type: r.type,
          revenue: r._sum.paidAmount || 0,
        })),
        monthlyRevenue,
        revenueByCounselor: revenueByCounselorData,
      },
    })
  } catch (error) {
    console.error('Get revenue data error:', error)
    return NextResponse.json({ error: 'Failed to fetch revenue data.' }, { status: 500 })
  }
}

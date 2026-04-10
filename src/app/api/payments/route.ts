import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get('studentId')
    const type = searchParams.get('type')
    const status = searchParams.get('status')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = {}

    if (studentId) where.studentId = studentId
    if (type) where.type = type
    if (status) where.status = status

    // Non-admin: only see payments from branch students
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor' && user.role !== 'Finance') {
      if (user.branchId && !studentId) {
        where.student = { branchId: user.branchId }
      }
    }

    const [payments, total] = await Promise.all([
      db.payment.findMany({
        where,
        include: {
          student: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.payment.count({ where }),
    ])

    return NextResponse.json({ data: payments, total, page, limit })
  } catch (error) {
    console.error('Get payments error:', error)
    return NextResponse.json({ error: 'Failed to fetch payments.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const body = await request.json()
    const {
      studentId, type, amount, currency, status,
      dueDate, paidDate, paidAmount, receipt, invoiceNumber, notes,
    } = body

    if (!studentId || !type || amount === undefined) {
      return NextResponse.json(
        { error: 'Student ID, type, and amount are required.' },
        { status: 400 }
      )
    }

    const student = await db.student.findUnique({
      where: { id: studentId },
      select: { id: true, branchId: true },
    })
    if (!student) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
    }

    const payment = await db.payment.create({
      data: {
        studentId,
        type,
        amount: parseFloat(String(amount)),
        currency: currency || 'INR',
        status: status || 'Pending',
        dueDate: dueDate ? new Date(dueDate) : null,
        paidDate: paidDate ? new Date(paidDate) : null,
        paidAmount: paidAmount ? parseFloat(String(paidAmount)) : 0,
        receipt,
        invoiceNumber,
        notes,
        createdBy: user.id,
      },
      include: {
        student: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return NextResponse.json({ data: payment }, { status: 201 })
  } catch (error) {
    console.error('Create payment error:', error)
    return NextResponse.json({ error: 'Failed to create payment.' }, { status: 500 })
  }
}

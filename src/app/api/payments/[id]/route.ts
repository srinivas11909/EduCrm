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

    const payment = await db.payment.findUnique({
      where: { id },
      include: {
        student: {
          select: {
            id: true, firstName: true, lastName: true, email: true, branchId: true,
          },
        },
      },
    })

    if (!payment) {
      return NextResponse.json({ error: 'Payment not found.' }, { status: 404 })
    }

    return NextResponse.json({ data: payment })
  } catch (error) {
    console.error('Get payment error:', error)
    return NextResponse.json({ error: 'Failed to fetch payment.' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const existing = await db.payment.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Payment not found.' }, { status: 404 })
    }

    const body = await request.json()
    const { type, amount, currency, status, dueDate, paidDate, paidAmount, receipt, invoiceNumber, notes } = body

    const updateData: Record<string, unknown> = {}
    if (type !== undefined) updateData.type = type
    if (amount !== undefined) updateData.amount = parseFloat(String(amount))
    if (currency !== undefined) updateData.currency = currency
    if (status !== undefined) {
      updateData.status = status
      if (status === 'Paid' && !paidDate) {
        updateData.paidDate = new Date()
        updateData.paidAmount = existing.amount
      }
    }
    if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null
    if (paidDate !== undefined) updateData.paidDate = paidDate ? new Date(paidDate) : null
    if (paidAmount !== undefined) updateData.paidAmount = parseFloat(String(paidAmount))
    if (receipt !== undefined) updateData.receipt = receipt
    if (invoiceNumber !== undefined) updateData.invoiceNumber = invoiceNumber
    if (notes !== undefined) updateData.notes = notes

    const payment = await db.payment.update({
      where: { id },
      data: updateData,
      include: {
        student: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return NextResponse.json({ data: payment })
  } catch (error) {
    console.error('Update payment error:', error)
    return NextResponse.json({ error: 'Failed to update payment.' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    if (user.role !== 'Admin' && user.role !== 'Finance') {
      return NextResponse.json({ error: 'Only Admin or Finance can delete payments.' }, { status: 403 })
    }

    const { id } = await params
    const existing = await db.payment.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Payment not found.' }, { status: 404 })
    }

    await db.payment.delete({ where: { id } })

    return NextResponse.json({ message: 'Payment deleted successfully.' })
  } catch (error) {
    console.error('Delete payment error:', error)
    return NextResponse.json({ error: 'Failed to delete payment.' }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult
    const { id } = await params

    const existing = await db.commission.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Commission not found.' }, { status: 404 })
    }

    const body = await request.json()
    const { receivedAmount, status, receivedDate, invoiceNumber, notes } = body

    const updateData: Record<string, unknown> = {}

    if (receivedAmount !== undefined) {
      updateData.receivedAmount = parseFloat(String(receivedAmount))
      // Auto-update status if full amount received
      if (updateData.receivedAmount >= existing.expectedAmount) {
        updateData.status = 'Received'
        if (!receivedDate) updateData.receivedDate = new Date()
      } else if (updateData.receivedAmount > 0) {
        updateData.status = 'Partial'
      }
    }

    if (status !== undefined) {
      updateData.status = status
      if (status === 'Received' && !receivedDate) {
        updateData.receivedDate = new Date()
      }
    }

    if (receivedDate !== undefined) updateData.receivedDate = receivedDate ? new Date(receivedDate) : null
    if (invoiceNumber !== undefined) updateData.invoiceNumber = invoiceNumber
    if (notes !== undefined) updateData.notes = notes

    const commission = await db.commission.update({
      where: { id },
      data: updateData,
      include: {
        university: { select: { id: true, name: true } },
        student: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return NextResponse.json({ data: commission })
  } catch (error) {
    console.error('Update commission error:', error)
    return NextResponse.json({ error: 'Failed to update commission.' }, { status: 500 })
  }
}

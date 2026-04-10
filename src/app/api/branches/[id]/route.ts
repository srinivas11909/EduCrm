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

    if (user.role !== 'Admin') {
      return NextResponse.json({ error: 'Only Admin can update branches.' }, { status: 403 })
    }

    const existing = await db.branch.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Branch not found.' }, { status: 404 })
    }

    const body = await request.json()
    const { name, address, city, state, country, phone, email, isActive } = body

    const updateData: Record<string, unknown> = {}
    if (name !== undefined) updateData.name = name
    if (address !== undefined) updateData.address = address
    if (city !== undefined) updateData.city = city
    if (state !== undefined) updateData.state = state
    if (country !== undefined) updateData.country = country
    if (phone !== undefined) updateData.phone = phone
    if (email !== undefined) updateData.email = email
    if (isActive !== undefined) updateData.isActive = isActive

    const branch = await db.branch.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({ data: branch })
  } catch (error) {
    console.error('Update branch error:', error)
    return NextResponse.json({ error: 'Failed to update branch.' }, { status: 500 })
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
    const { id } = await params

    if (user.role !== 'Admin') {
      return NextResponse.json({ error: 'Only Admin can delete branches.' }, { status: 403 })
    }

    const existing = await db.branch.findUnique({
      where: { id },
      include: {
        _count: { select: { counselors: true, leads: true, students: true } },
      },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Branch not found.' }, { status: 404 })
    }

    const totalRelated = existing._count.counselors + existing._count.leads + existing._count.students
    if (totalRelated > 0) {
      return NextResponse.json(
        { error: `Cannot delete branch with ${totalRelated} related records. Deactivate it instead.` },
        { status: 400 }
      )
    }

    await db.branch.delete({ where: { id } })

    return NextResponse.json({ message: 'Branch deleted successfully.' })
  } catch (error) {
    console.error('Delete branch error:', error)
    return NextResponse.json({ error: 'Failed to delete branch.' }, { status: 500 })
  }
}

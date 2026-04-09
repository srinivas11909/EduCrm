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

    const university = await db.university.findUnique({
      where: { id },
      include: {
        courses: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
        _count: {
          select: {
            applications: true,
            commissions: true,
            events: true,
          },
        },
      },
    })

    if (!university) {
      return NextResponse.json({ error: 'University not found.' }, { status: 404 })
    }

    return NextResponse.json({ data: university })
  } catch (error) {
    console.error('Get university error:', error)
    return NextResponse.json({ error: 'Failed to fetch university.' }, { status: 500 })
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

    const existing = await db.university.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'University not found.' }, { status: 404 })
    }

    const body = await request.json()
    const {
      name, country, city, ranking, rankingSource, website,
      partnershipStatus, contactPerson, contactEmail, contactPhone,
      applicationPortal, requirements, commissionType, commissionValue,
      commissionTerms, isActive, notes, logo,
    } = body

    const updateData: Record<string, unknown> = {}
    if (name !== undefined) updateData.name = name
    if (country !== undefined) updateData.country = country
    if (city !== undefined) updateData.city = city
    if (ranking !== undefined) updateData.ranking = ranking
    if (rankingSource !== undefined) updateData.rankingSource = rankingSource
    if (website !== undefined) updateData.website = website
    if (partnershipStatus !== undefined) updateData.partnershipStatus = partnershipStatus
    if (contactPerson !== undefined) updateData.contactPerson = contactPerson
    if (contactEmail !== undefined) updateData.contactEmail = contactEmail
    if (contactPhone !== undefined) updateData.contactPhone = contactPhone
    if (applicationPortal !== undefined) updateData.applicationPortal = applicationPortal
    if (requirements !== undefined) updateData.requirements = requirements
    if (commissionType !== undefined) updateData.commissionType = commissionType
    if (commissionValue !== undefined) updateData.commissionValue = commissionValue
    if (commissionTerms !== undefined) updateData.commissionTerms = commissionTerms
    if (isActive !== undefined) updateData.isActive = isActive
    if (notes !== undefined) updateData.notes = notes
    if (logo !== undefined) updateData.logo = logo

    const university = await db.university.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({ data: university })
  } catch (error) {
    console.error('Update university error:', error)
    return NextResponse.json({ error: 'Failed to update university.' }, { status: 500 })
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

    const existing = await db.university.findUnique({
      where: { id },
      include: { _count: { select: { applications: true, courses: true } } },
    })
    if (!existing) {
      return NextResponse.json({ error: 'University not found.' }, { status: 404 })
    }

    if (existing._count.applications > 0) {
      return NextResponse.json(
        { error: 'Cannot delete university with existing applications. Deactivate it instead.' },
        { status: 400 }
      )
    }

    await db.university.delete({ where: { id } })

    return NextResponse.json({ message: 'University deleted successfully.' })
  } catch (error) {
    console.error('Delete university error:', error)
    return NextResponse.json({ error: 'Failed to delete university.' }, { status: 500 })
  }
}

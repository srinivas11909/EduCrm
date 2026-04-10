import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const source = searchParams.get('source')
    const counselorId = searchParams.get('counselorId')
    const search = searchParams.get('search')
    const branchId = searchParams.get('branchId')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: Record<string, unknown> = {}

    // Non-admin users can only see their branch
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (user.branchId) where.branchId = user.branchId
    } else if (branchId) {
      where.branchId = branchId
    }

    if (status) where.status = status
    if (source) where.source = source
    if (counselorId) where.counselorId = counselorId

    if (search) {
      where.OR = [
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
      ]
    }

    const [leads, total] = await Promise.all([
      db.lead.findMany({
        where,
        include: {
          counselor: { select: { id: true, name: true, email: true } },
          branch: { select: { id: true, name: true } },
          _count: { select: { communications: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.lead.count({ where }),
    ])

    return NextResponse.json({ data: leads, total, page, limit })
  } catch (error) {
    console.error('Get leads error:', error)
    return NextResponse.json({ error: 'Failed to fetch leads.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    if (user.role === 'Viewer') {
      return NextResponse.json({ error: 'Viewers have read-only access.' }, { status: 403 })
    }

    const body = await request.json()
    const {
      firstName,
      lastName,
      email,
      phone,
      secondaryPhone,
      source,
      utmSource,
      utmMedium,
      utmCampaign,
      referralName,
      counselorId,
      branchId,
      followUpDate,
      notes,
      tags,
    } = body

    if (!firstName || !lastName || !email || !phone) {
      return NextResponse.json(
        { error: 'First name, last name, email, and phone are required.' },
        { status: 400 }
      )
    }

    // Check for duplicate
    const existing = await db.lead.findUnique({
      where: { email_phone: { email, phone } },
    })

    if (existing) {
      return NextResponse.json(
        { error: 'A lead with this email and phone already exists.', duplicateLeadId: existing.id },
        { status: 409 }
      )
    }

    // Auto-assign counselor if not provided
    let assignedCounselorId = counselorId
    if (!assignedCounselorId) {
      const effectiveBranchId = branchId || user.branchId
      const counselors = await db.counselor.findMany({
        where: {
          isActive: true,
          role: { in: ['Admin', 'Senior Counselor', 'Counselor'] },
          ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
        },
        select: {
          id: true,
          _count: { select: { leads: { where: { status: { not: 'Dropped' } } } } },
        },
        orderBy: { _count: { leads: 'asc' } },
        take: 1,
      })

      if (counselors.length > 0) {
        assignedCounselorId = counselors[0].id
      }
    }

    const lead = await db.lead.create({
      data: {
        firstName,
        lastName,
        email,
        phone,
        secondaryPhone,
        source: source || 'Walk-in',
        utmSource,
        utmMedium,
        utmCampaign,
        referralName,
        status: 'New',
        counselorId: assignedCounselorId,
        branchId: branchId || user.branchId,
        assignedAt: assignedCounselorId ? new Date() : null,
        followUpDate: followUpDate ? new Date(followUpDate) : null,
        notes,
        tags,
      },
      include: {
        counselor: { select: { id: true, name: true, email: true } },
        branch: { select: { id: true, name: true } },
      },
    })

    // Create notification for assigned counselor
    if (assignedCounselorId && assignedCounselorId !== user.id) {
      await db.notification.create({
        data: {
          userId: assignedCounselorId,
          title: 'New Lead Assigned',
          message: `${firstName} ${lastName} has been assigned to you as a new lead.`,
          type: 'Lead',
          link: `/leads/${lead.id}`,
        },
      })
    }

    return NextResponse.json({ data: lead }, { status: 201 })
  } catch (error) {
    console.error('Create lead error:', error)
    return NextResponse.json({ error: 'Failed to create lead.' }, { status: 500 })
  }
}

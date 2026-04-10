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

    const student = await db.student.findUnique({
      where: { id },
      include: {
        branch: { select: { id: true, name: true } },
        lead: { select: { id: true, source: true } },
        academicHistory: { orderBy: { startDate: 'desc' } },
        testScores: { orderBy: { testDate: 'desc' } },
        applications: {
          include: {
            university: { select: { id: true, name: true, country: true, city: true } },
            course: { select: { id: true, name: true, level: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        documents: { orderBy: { createdAt: 'desc' } },
        communications: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        payments: { orderBy: { createdAt: 'desc' } },
        _count: {
          select: {
            applications: true,
            documents: true,
            communications: true,
            payments: true,
            tasks: true,
          },
        },
      },
    })

    if (!student) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
    }

    // Branch scoping
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (student.branchId && student.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    return NextResponse.json({ data: student })
  } catch (error) {
    console.error('Get student error:', error)
    return NextResponse.json({ error: 'Failed to fetch student.' }, { status: 500 })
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

    if (user.role === 'Viewer') {
      return NextResponse.json({ error: 'Viewers have read-only access.' }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()

    const existing = await db.student.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
    }

    // Branch scoping
    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (existing.branchId && existing.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    // If email is being changed, check uniqueness
    if (body.email && body.email !== existing.email) {
      const emailExists = await db.student.findUnique({ where: { email: body.email } })
      if (emailExists) {
        return NextResponse.json({ error: 'A student with this email already exists.' }, { status: 409 })
      }
    }

    const {
      firstName, lastName, email, phone, secondaryPhone,
      dateOfBirth, gender, nationality, address, city, state,
      country, zipCode, passportNumber, passportExpiry,
      emergencyName, emergencyPhone, emergencyRelation,
      photo, preferredCountries, preferredCourses, budgetRange,
      counselorId, status,
    } = body

    const updateData: Record<string, unknown> = {}
    if (firstName !== undefined) updateData.firstName = firstName
    if (lastName !== undefined) updateData.lastName = lastName
    if (email !== undefined) updateData.email = email
    if (phone !== undefined) updateData.phone = phone
    if (secondaryPhone !== undefined) updateData.secondaryPhone = secondaryPhone
    if (dateOfBirth !== undefined) updateData.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null
    if (gender !== undefined) updateData.gender = gender
    if (nationality !== undefined) updateData.nationality = nationality
    if (address !== undefined) updateData.address = address
    if (city !== undefined) updateData.city = city
    if (state !== undefined) updateData.state = state
    if (country !== undefined) updateData.country = country
    if (zipCode !== undefined) updateData.zipCode = zipCode
    if (passportNumber !== undefined) updateData.passportNumber = passportNumber
    if (passportExpiry !== undefined) updateData.passportExpiry = passportExpiry ? new Date(passportExpiry) : null
    if (emergencyName !== undefined) updateData.emergencyName = emergencyName
    if (emergencyPhone !== undefined) updateData.emergencyPhone = emergencyPhone
    if (emergencyRelation !== undefined) updateData.emergencyRelation = emergencyRelation
    if (photo !== undefined) updateData.photo = photo
    if (preferredCountries !== undefined) updateData.preferredCountries = preferredCountries
    if (preferredCourses !== undefined) updateData.preferredCourses = preferredCourses
    if (budgetRange !== undefined) updateData.budgetRange = budgetRange
    if (counselorId !== undefined) updateData.counselorId = counselorId
    if (status !== undefined) updateData.status = status

    const student = await db.student.update({
      where: { id },
      data: updateData,
      include: {
        branch: { select: { id: true, name: true } },
      },
    })

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        action: 'UPDATE',
        entityType: 'Student',
        entityId: id,
        oldValue: JSON.stringify({ email: existing.email }),
        newValue: JSON.stringify({ email: student.email }),
      },
    })

    return NextResponse.json({ data: student })
  } catch (error) {
    console.error('Update student error:', error)
    return NextResponse.json({ error: 'Failed to update student.' }, { status: 500 })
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

    if (user.role === 'Viewer') {
      return NextResponse.json({ error: 'Viewers have read-only access.' }, { status: 403 })
    }

    const { id } = await params

    const existing = await db.student.findUnique({
      where: { id },
      select: { id: true, branchId: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
    }

    if (user.role !== 'Admin' && user.role !== 'Senior Counselor') {
      if (existing.branchId && existing.branchId !== user.branchId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 })
      }
    }

    await db.student.delete({ where: { id } })

    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        action: 'DELETE',
        entityType: 'Student',
        entityId: id,
      },
    })

    return NextResponse.json({ message: 'Student deleted successfully.' })
  } catch (error) {
    console.error('Delete student error:', error)
    return NextResponse.json({ error: 'Failed to delete student.' }, { status: 500 })
  }
}

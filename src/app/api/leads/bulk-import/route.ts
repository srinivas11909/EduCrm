import { NextRequest, NextResponse } from 'next/server'
import Papa from 'papaparse'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded.' }, { status: 400 })
    }

    const fileContent = await file.text()

    const parsed = Papa.parse(fileContent, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header: string) => header.trim(),
    })

    if (parsed.errors.length > 0) {
      return NextResponse.json(
        { error: 'CSV parsing errors.', details: parsed.errors.slice(0, 5) },
        { status: 400 }
      )
    }

    const rows = parsed.data as Record<string, string>[]
    let successCount = 0
    let failCount = 0
    let duplicateCount = 0
    const errors: { row: number; error: string }[] = []

    // Get counselors for auto-assignment
    const counselors = await db.counselor.findMany({
      where: {
        isActive: true,
        role: { in: ['Admin', 'Senior Counselor', 'Counselor'] },
        ...(user.branchId ? { branchId: user.branchId } : {}),
      },
      select: { id: true },
    })

    let counselorIndex = 0

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const firstName = row['firstName'] || row['first_name'] || row['First Name']?.trim()
      const lastName = row['lastName'] || row['last_name'] || row['Last Name']?.trim()
      const email = (row['email'] || row['Email'] || '').trim().toLowerCase()
      const phone = (row['phone'] || row['Phone'] || row['mobile'] || '').trim()
      const source = row['source'] || row['Source'] || 'CSV Import'
      const notes = row['notes'] || row['Notes'] || ''

      if (!firstName || !lastName || !email || !phone) {
        failCount++
        errors.push({ row: i + 2, error: 'Missing required fields (firstName, lastName, email, phone).' })
        continue
      }

      // Check for duplicate
      try {
        const existing = await db.lead.findUnique({
          where: { email_phone: { email, phone } },
        })

        if (existing) {
          duplicateCount++
          failCount++
          errors.push({ row: i + 2, error: `Duplicate lead: ${email}` })
          continue
        }

        const assignedCounselorId = counselors.length > 0
          ? counselors[counselorIndex % counselors.length].id
          : null
        counselorIndex++

        await db.lead.create({
          data: {
            firstName,
            lastName,
            email,
            phone,
            source,
            notes,
            status: 'New',
            counselorId: assignedCounselorId,
            branchId: user.branchId,
            assignedAt: assignedCounselorId ? new Date() : null,
          },
        })

        successCount++
      } catch {
        failCount++
        errors.push({ row: i + 2, error: 'Database error creating lead.' })
      }
    }

    return NextResponse.json({
      data: {
        total: rows.length,
        success: successCount,
        failed: failCount,
        duplicates: duplicateCount,
        errors,
      },
    })
  } catch (error) {
    console.error('Bulk import error:', error)
    return NextResponse.json({ error: 'Failed to import leads.' }, { status: 500 })
  }
}

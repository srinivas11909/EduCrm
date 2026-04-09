import { NextRequest, NextResponse } from 'next/server'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

function parseCSV(content: string): Record<string, string>[] {
  const parsed = Papa.parse(content, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header: string) => header.trim(),
  })
  if (parsed.errors.length > 0) {
    throw new Error('CSV parsing errors: ' + parsed.errors.slice(0, 5).map(e => e.message).join(', '))
  }
  return parsed.data as Record<string, string>[]
}

function parseExcel(buffer: ArrayBuffer): Record<string, string>[] {
  const workbook = XLSX.read(buffer, { type: 'array' })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) {
    throw new Error('Excel file has no sheets.')
  }
  const sheet = workbook.Sheets[sheetName]
  const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })

  // Normalize all values to strings
  return jsonData.map(row => {
    const normalized: Record<string, string> = {}
    for (const [key, value] of Object.entries(row)) {
      normalized[key.trim()] = String(value).trim()
    }
    return normalized
  })
}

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

    const fileName = file.name.toLowerCase()
    let rows: Record<string, string>[]

    if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      // Parse Excel file
      const buffer = await file.arrayBuffer()
      rows = parseExcel(buffer)
    } else if (fileName.endsWith('.csv')) {
      // Parse CSV file
      const fileContent = await file.text()
      rows = parseCSV(fileContent)
    } else {
      return NextResponse.json(
        { error: 'Unsupported file format. Please upload a CSV (.csv) or Excel (.xlsx, .xls) file.' },
        { status: 400 }
      )
    }

    if (rows.length === 0) {
      return NextResponse.json(
        { error: 'The file appears to be empty or has no data rows.' },
        { status: 400 }
      )
    }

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

      // Support various column name conventions
      const firstName = row['firstName'] || row['first_name'] || row['First Name'] || row['FIRST NAME'] || ''
      const lastName = row['lastName'] || row['last_name'] || row['Last Name'] || row['LAST NAME'] || ''
      const email = (row['email'] || row['Email'] || row['EMAIL'] || '').toLowerCase()
      const phone = (row['phone'] || row['Phone'] || row['PHONE'] || row['mobile'] || row['Mobile'] || '').trim()
      const source = row['source'] || row['Source'] || row['SOURCE'] || 'Import'
      const notes = row['notes'] || row['Notes'] || row['NOTES'] || ''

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
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim(),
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
    const message = error instanceof Error ? error.message : 'Failed to import leads.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

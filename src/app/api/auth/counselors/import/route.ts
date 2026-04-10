import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate, authorize } from '@/lib/auth-middleware'
import { hashPassword, ROLES, type Role } from '@/lib/auth'
import * as XLSX from 'xlsx'

export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult

    const { user: authUser } = authResult
    const roleCheck = authorize('Admin')(authUser)
    if (roleCheck) return roleCheck

    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded.' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())

    let rows: Record<string, string>[] = []

    if (file.name.endsWith('.csv')) {
      // Parse CSV
      const text = buffer.toString('utf-8')
      const parsed = XLSX.read(text, { type: 'string' })
      const sheet = parsed.Sheets[parsed.SheetNames[0]]
      rows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet)
    } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
      // Parse Excel
      const workbook = XLSX.read(buffer, { type: 'buffer' })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      rows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet)
    } else {
      return NextResponse.json(
        { error: 'Unsupported file format. Please upload a CSV or Excel file.' },
        { status: 400 }
      )
    }

    if (rows.length === 0) {
      return NextResponse.json({ error: 'The file appears to be empty.' }, { status: 400 })
    }

    // Flexible column name mapping
    const normalizeKey = (key: string): string => {
      const k = key.trim().toLowerCase().replace(/[_\s-]+/g, '')
      const map: Record<string, string> = {
        name: 'name',
        fullname: 'name',
        email: 'email',
        'emailaddress': 'email',
        'emailid': 'email',
        password: 'password',
        pass: 'password',
        role: 'role',
        phone: 'phone',
        phonenumber: 'phone',
        mobile: 'phone',
        contact: 'phone',
        contactnumber: 'phone',
        branchid: 'branchId',
        branch: 'branchId',
        branchname: 'branchId',
      }
      return map[k] || k
    }

    let success = 0
    let failed = 0
    const errors: string[] = []

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i]
      const row: Record<string, string> = {}
      for (const [key, value] of Object.entries(raw)) {
        row[normalizeKey(key)] = String(value ?? '').trim()
      }

      const name = row.name
      const email = row.email
      const password = row.password
      const role = row.role || 'Counselor'
      const phone = row.phone || null
      const branchId = row.branchId || null

      // Validation
      if (!name || !email || !password) {
        failed++
        errors.push(`Row ${i + 2}: Missing required fields (name, email, or password)`)
        continue
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(email)) {
        failed++
        errors.push(`Row ${i + 2}: Invalid email "${email}"`)
        continue
      }

      if (password.length < 6) {
        failed++
        errors.push(`Row ${i + 2}: Password too short (min 6 chars)`)
        continue
      }

      if (!ROLES.includes(role as Role)) {
        failed++
        errors.push(`Row ${i + 2}: Invalid role "${role}". Must be one of: ${ROLES.join(', ')}`)
        continue
      }

      // Check for existing email
      const existing = await db.counselor.findUnique({ where: { email } })
      if (existing) {
        failed++
        errors.push(`Row ${i + 2}: Email "${email}" already exists`)
        continue
      }

      // Validate branch if provided
      if (branchId) {
        const branch = await db.branch.findUnique({ where: { id: branchId } })
        if (!branch) {
          failed++
          errors.push(`Row ${i + 2}: Branch "${branchId}" not found`)
          continue
        }
      }

      // Create counselor
      const hashedPassword = await hashPassword(password)
      await db.counselor.create({
        data: {
          name,
          email,
          password: hashedPassword,
          role,
          phone,
          branchId,
        },
      })

      success++
    }

    return NextResponse.json({
      data: {
        total: rows.length,
        success,
        failed,
        errors: errors.length > 0 ? errors : undefined,
      },
    })
  } catch (error) {
    console.error('Import counselors error:', error)
    return NextResponse.json(
      { error: 'Failed to import counselors. Please check the file format and try again.' },
      { status: 500 }
    )
  }
}

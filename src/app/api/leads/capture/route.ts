import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

/**
 * Public lead capture endpoint — NO authentication required.
 * Secured via CAPTURE_API_KEY environment variable or query param.
 *
 * Usage:
 *   POST /api/leads/capture
 *   Headers: { "x-api-key": "<your-key>" }  OR  ?key=<your-key>
 *
 * Supported integrations:
 *   - Facebook / Instagram Lead Ads (webhook)
 *   - Google Ads form submissions
 *   - Any custom HTML form (method="POST")
 *   - Zapier / Make / n8n webhooks
 */

// ─── Rate limiting (simple in-memory) ────────────────────────────────
const rateLimitMap = new Map<string, { count: number; resetAt: number }>()
const RATE_LIMIT_WINDOW = 60_000 // 1 minute
const RATE_LIMIT_MAX = 30 // max requests per window per IP

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(ip)
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW })
    return false
  }
  entry.count++
  return entry.count > RATE_LIMIT_MAX
}

// ─── API Key validation ─────────────────────────────────────────────
function validateApiKey(request: NextRequest): boolean {
  const envKey = process.env.CAPTURE_API_KEY

  // If no key configured, allow all (dev mode)
  if (!envKey) return true

  // Check header
  const headerKey = request.headers.get('x-api-key')
  if (headerKey && headerKey === envKey) return true

  // Check query param
  const url = new URL(request.url)
  const queryKey = url.searchParams.get('key')
  if (queryKey && queryKey === envKey) return true

  return false
}

// ─── Facebook / Instagram Lead Ad field mapping ─────────────────────
function mapFacebookFields(entry: Record<string, unknown>): Record<string, string> {
  const getValue = (fields: unknown[], name: string): string => {
    const field = fields?.find((f: unknown) => (f as Record<string, unknown>).name === name)
    return (field as Record<string, unknown>)?.value?.toString() || ''
  }

  const fields = (entry.field_data || []) as unknown[]

  return {
    firstName: getValue(fields, 'first_name') || getValue(fields, 'name') || '',
    lastName: getValue(fields, 'last_name') || getValue(fields, 'full_name') || '',
    email: getValue(fields, 'email') || '',
    phone: getValue(fields, 'phone_number') || getValue(fields, 'phone') || '',
  }
}

// ─── POST handler ────────────────────────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown'
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please try again later.' },
        { status: 429 }
      )
    }

    // API key check
    if (!validateApiKey(request)) {
      return NextResponse.json(
        { error: 'Invalid or missing API key.' },
        { status: 401 }
      )
    }

    const contentType = request.headers.get('content-type') || ''
    let leadData: Record<string, string> = {}

    // ─── Parse based on content type / platform ──────────────────────
    if (contentType.includes('application/json')) {
      const body = await request.json()

      // Facebook / Instagram Lead Ads webhook format
      if (body.entry && Array.isArray(body.entry)) {
        const entry = body.entry[0]
        if (entry?.changes?.[0]?.value) {
          const fbLead = entry.changes[0].value
          leadData = {
            ...mapFacebookFields(fbLead),
            source: 'Social Media',
            utmSource: 'facebook',
            utmMedium: 'lead_ad',
            utmCampaign: fbLead.campaign_id?.toString() || body.campaign_id?.toString() || '',
          }
        }
      }
      // Standard JSON format
      else {
        leadData = {
          firstName: body.firstName || body.first_name || '',
          lastName: body.lastName || body.last_name || '',
          email: body.email || '',
          phone: body.phone || body.phone_number || '',
          secondaryPhone: body.secondaryPhone || '',
          source: body.source || 'Website',
          utmSource: body.utmSource || body.utm_source || '',
          utmMedium: body.utmMedium || body.utm_medium || '',
          utmCampaign: body.utmCampaign || body.utm_campaign || '',
          referralName: body.referralName || body.referral_name || '',
          tags: body.tags || '',
          notes: body.notes || '',
        }
      }
    }
    // Form URL-encoded (HTML form submissions)
    else if (contentType.includes('application/x-www-form-urlencoded')) {
      const formData = await request.formData()
      leadData = {
        firstName: formData.get('firstName')?.toString() || formData.get('first_name')?.toString() || '',
        lastName: formData.get('lastName')?.toString() || formData.get('last_name')?.toString() || '',
        email: formData.get('email')?.toString() || '',
        phone: formData.get('phone')?.toString() || formData.get('phone_number')?.toString() || '',
        secondaryPhone: formData.get('secondaryPhone')?.toString() || '',
        source: formData.get('source')?.toString() || 'Website',
        utmSource: formData.get('utm_source')?.toString() || '',
        utmMedium: formData.get('utm_medium')?.toString() || '',
        utmCampaign: formData.get('utm_campaign')?.toString() || '',
        referralName: formData.get('referralName')?.toString() || '',
        tags: formData.get('tags')?.toString() || '',
        notes: formData.get('notes')?.toString() || '',
      }
    }
    // Multipart form data
    else if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      leadData = {
        firstName: formData.get('firstName')?.toString() || formData.get('first_name')?.toString() || '',
        lastName: formData.get('lastName')?.toString() || formData.get('last_name')?.toString() || '',
        email: formData.get('email')?.toString() || '',
        phone: formData.get('phone')?.toString() || formData.get('phone_number')?.toString() || '',
        secondaryPhone: formData.get('secondaryPhone')?.toString() || '',
        source: formData.get('source')?.toString() || 'Website',
        utmSource: formData.get('utm_source')?.toString() || '',
        utmMedium: formData.get('utm_medium')?.toString() || '',
        utmCampaign: formData.get('utm_campaign')?.toString() || '',
        referralName: formData.get('referralName')?.toString() || '',
        tags: formData.get('tags')?.toString() || '',
        notes: formData.get('notes')?.toString() || '',
      }
    } else {
      return NextResponse.json(
        { error: 'Unsupported content type. Use JSON or form-encoded data.' },
        { status: 415 }
      )
    }

    // ─── Validate required fields ─────────────────────────────────────
    const firstName = leadData.firstName?.trim()
    const lastName = leadData.lastName?.trim()
    const email = leadData.email?.trim()
    const phone = leadData.phone?.trim()

    if (!firstName || !lastName || !email || !phone) {
      return NextResponse.json(
        {
          error: 'Missing required fields.',
          details: {
            firstName: !firstName ? 'required' : 'ok',
            lastName: !lastName ? 'required' : 'ok',
            email: !email ? 'required' : 'ok',
            phone: !phone ? 'required' : 'ok',
          },
        },
        { status: 400 }
      )
    }

    // ─── Duplicate check ──────────────────────────────────────────────
    const existing = await db.lead.findUnique({
      where: { email_phone: { email, phone } },
    })

    if (existing) {
      return NextResponse.json(
        {
          error: 'Duplicate lead',
          message: 'A lead with this email and phone already exists.',
          duplicateLeadId: existing.id,
        },
        { status: 409 }
      )
    }

    // ─── Auto-assign to least-busy counselor ──────────────────────────
    let assignedCounselorId: string | null = null
    const counselors = await db.counselor.findMany({
      where: {
        isActive: true,
        role: { in: ['Admin', 'Senior Counselor', 'Counselor'] },
      },
      select: {
        id: true,
        _count: { select: { leads: { where: { status: { not: 'Dropped' } } } } },
      },
    })

    // Sort by fewest active leads and pick the first
    counselors.sort((a, b) => a._count.leads - b._count.leads)

    if (counselors.length > 0) {
      assignedCounselorId = counselors[0].id
    }

    // ─── Create the lead ──────────────────────────────────────────────
    const lead = await db.lead.create({
      data: {
        firstName,
        lastName,
        email,
        phone,
        secondaryPhone: leadData.secondaryPhone || null,
        source: leadData.source || 'Website',
        utmSource: leadData.utmSource || null,
        utmMedium: leadData.utmMedium || null,
        utmCampaign: leadData.utmCampaign || null,
        referralName: leadData.referralName || null,
        status: 'New',
        counselorId: assignedCounselorId,
        assignedAt: assignedCounselorId ? new Date() : null,
        notes: leadData.notes || null,
        tags: leadData.tags || null,
      },
      include: {
        counselor: { select: { id: true, name: true, email: true } },
        branch: { select: { id: true, name: true } },
      },
    })

    // ─── Notify assigned counselor ────────────────────────────────────
    if (assignedCounselorId) {
      await db.notification.create({
        data: {
          userId: assignedCounselorId,
          title: 'New Campaign Lead',
          message: `${firstName} ${lastName} came in via ${leadData.source || 'campaign'} (UTM: ${leadData.utmSource || 'direct'}).`,
          type: 'Lead',
        },
      })
    }

    // ─── Audit log ────────────────────────────────────────────────────
    await db.auditLog.create({
      data: {
        userId: 'system',
        action: 'CREATE',
        entityType: 'Lead',
        entityId: lead.id,
        newValue: JSON.stringify({ source: 'campaign_capture', utmSource: leadData.utmSource }),
        ipAddress: ip,
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Lead captured successfully!',
        data: {
          id: lead.id,
          firstName: lead.firstName,
          lastName: lead.lastName,
          email: lead.email,
          status: lead.status,
          assignedTo: lead.counselor?.name || null,
        },
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Lead capture error:', error)
    return NextResponse.json(
      { error: 'Internal server error. Failed to capture lead.' },
      { status: 500 }
    )
  }
}

// ─── GET handler — health check & documentation ──────────────────────
export async function GET() {
  return NextResponse.json({
    endpoint: '/api/leads/capture',
    method: 'POST',
    description: 'Public lead capture webhook for campaign integrations.',
    authentication: 'API key via header (x-api-key) or query param (?key=). Set CAPTURE_API_KEY in .env.',
    supportedFormats: ['application/json', 'application/x-www-form-urlencoded', 'multipart/form-data'],
    requiredFields: ['firstName', 'lastName', 'email', 'phone'],
    optionalFields: ['secondaryPhone', 'source', 'utmSource', 'utmMedium', 'utmCampaign', 'referralName', 'tags', 'notes'],
    integrations: [
      {
        platform: 'Instagram / Facebook Lead Ads',
        method: 'Configure webhook URL in Meta Business Suite pointing to this endpoint. Data is auto-parsed from Facebook\'s lead_gen format.',
      },
      {
        platform: 'Google Ads',
        method: 'Use Google Ads form submissions with webhook extension, or send via Zapier.',
      },
      {
        platform: 'HTML Form (embeddable)',
        method: 'POST a form with name/email/phone fields to this endpoint. UTM params are auto-captured.',
      },
      {
        platform: 'Zapier / Make / n8n',
        method: 'Create a webhook step that sends JSON to this endpoint.',
      },
    ],
  })
}

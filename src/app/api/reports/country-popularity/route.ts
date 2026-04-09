import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/auth-middleware'

export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticate(request)
    if (authResult instanceof NextResponse) return authResult
    const { user } = authResult

    // Role-based branch filtering
    const isManager = user.role === 'Admin' || user.role === 'Senior Counselor'
    const appBranchFilter = (!isManager && user.branchId)
      ? { status: 'Active', student: { branchId: user.branchId } }
      : { status: 'Active' }
    const studentBranchFilter = (!isManager && user.branchId)
      ? { branchId: user.branchId, preferredCountries: { not: null } }
      : { preferredCountries: { not: null } }

    // Country popularity based on applications
    const countryData = await db.application.groupBy({
      by: ['universityId'],
      _count: true,
      where: appBranchFilter,
    })

    const universityIds = countryData.map((c) => c.universityId)
    const universities = await db.university.findMany({
      where: { id: { in: universityIds } },
      select: { id: true, name: true, country: true, city: true },
    })

    const countryMap = new Map<string, { count: number; universities: string[] }>()
    for (const c of countryData) {
      const uni = universities.find((u) => u.id === c.universityId)
      if (uni) {
        const existing = countryMap.get(uni.country) || { count: 0, universities: [] }
        existing.count += c._count
        existing.universities.push(uni.name)
        countryMap.set(uni.country, existing)
      }
    }

    const countryPopularity = [...countryMap.entries()]
      .map(([country, data]) => ({
        country,
        applicationCount: data.count,
        universities: data.universities.length,
      }))
      .sort((a, b) => b.applicationCount - a.applicationCount)

    // Course level popularity
    const courseLevelData = await db.course.groupBy({
      by: ['level'],
      _count: true,
      where: { isActive: true },
    })

    const courseLevelPopularity = courseLevelData
      .map((c) => ({
        level: c.level || 'Unknown',
        count: c._count,
      }))
      .sort((a, b) => b.count - a.count)

    // Top universities by application count
    const topUniversities = countryData
      .map((c) => {
        const uni = universities.find((u) => u.id === c.universityId)
        return {
          universityId: c.universityId,
          universityName: uni?.name || 'Unknown',
          country: uni?.country || 'Unknown',
          city: uni?.city || '',
          applicationCount: c._count,
        }
      })
      .sort((a, b) => b.applicationCount - a.applicationCount)
      .slice(0, 20)

    // Student preferred countries
    const studentPrefs = await db.student.findMany({
      where: studentBranchFilter,
      select: { preferredCountries: true },
    })

    const preferredCountryCount: Record<string, number> = {}
    for (const sp of studentPrefs) {
      if (sp.preferredCountries) {
        const countries = sp.preferredCountries.split(',').map((c: string) => c.trim())
        for (const country of countries) {
          if (country) {
            preferredCountryCount[country] = (preferredCountryCount[country] || 0) + 1
          }
        }
      }
    }

    const preferredCountries = Object.entries(preferredCountryCount)
      .map(([country, count]) => ({ country, studentCount: count }))
      .sort((a, b) => b.studentCount - a.studentCount)

    return NextResponse.json({
      data: {
        countryPopularity,
        courseLevelPopularity,
        topUniversities,
        preferredCountries,
      },
    })
  } catch (error) {
    console.error('Get country popularity error:', error)
    return NextResponse.json({ error: 'Failed to fetch country popularity data.' }, { status: 500 })
  }
}

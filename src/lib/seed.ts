import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'

export interface SeedResult {
  success: boolean
  message: string
  data?: {
    branches: number
    counselors: number
    universities: number
    courses: number
    leads: number
    students: number
    tasks: number
  }
}

export async function seedDatabase(): Promise<SeedResult> {
  try {
    const results = { branches: 0, counselors: 0, universities: 0, courses: 0, leads: 0, students: 0, tasks: 0 }

    // ========== BRANCHES ==========
    const mainBranch = await db.branch.upsert({
      where: { id: 'branch_main' },
      update: {},
      create: {
        id: 'branch_main',
        name: 'Main Office',
        address: '123 Education Street',
        city: 'Mumbai',
        state: 'Maharashtra',
        country: 'India',
        phone: '+91-22-12345678',
        email: 'main@eduglobal.com',
        isActive: true,
      },
    })
    results.branches++

    const delhiBranch = await db.branch.upsert({
      where: { id: 'branch_delhi' },
      update: {},
      create: {
        id: 'branch_delhi',
        name: 'Delhi Branch',
        address: '456 Knowledge Park',
        city: 'New Delhi',
        state: 'Delhi',
        country: 'India',
        phone: '+91-11-98765432',
        email: 'delhi@eduglobal.com',
        isActive: true,
      },
    })
    results.branches++

    // ========== COUNSELORS ==========
    const adminPassword = await hashPassword('admin123')

    // Create default admin
    const admin = await db.counselor.upsert({
      where: { email: 'admin@crm.com' },
      update: {},
      create: {
        email: 'admin@crm.com',
        password: adminPassword,
        name: 'System Admin',
        role: 'Admin',
        phone: '+91-9876543210',
        branchId: mainBranch.id,
        isActive: true,
      },
    })
    results.counselors++

    // Create sample counselors
    const seniorCounselor = await db.counselor.upsert({
      where: { email: 'priya.sharma@eduglobal.com' },
      update: {},
      create: {
        email: 'priya.sharma@eduglobal.com',
        password: await hashPassword('password123'),
        name: 'Priya Sharma',
        role: 'Senior Counselor',
        phone: '+91-9876543211',
        branchId: mainBranch.id,
        isActive: true,
      },
    })
    results.counselors++

    const counselor1 = await db.counselor.upsert({
      where: { email: 'rahul.verma@eduglobal.com' },
      update: {},
      create: {
        email: 'rahul.verma@eduglobal.com',
        password: await hashPassword('password123'),
        name: 'Rahul Verma',
        role: 'Counselor',
        phone: '+91-9876543212',
        branchId: mainBranch.id,
        isActive: true,
      },
    })
    results.counselors++

    const counselor2 = await db.counselor.upsert({
      where: { email: 'anita.patel@eduglobal.com' },
      update: {},
      create: {
        email: 'anita.patel@eduglobal.com',
        password: await hashPassword('password123'),
        name: 'Anita Patel',
        role: 'Counselor',
        phone: '+91-9876543213',
        branchId: delhiBranch.id,
        isActive: true,
      },
    })
    results.counselors++

    const financeUser = await db.counselor.upsert({
      where: { email: 'meena.kapoor@eduglobal.com' },
      update: {},
      create: {
        email: 'meena.kapoor@eduglobal.com',
        password: await hashPassword('password123'),
        name: 'Meena Kapoor',
        role: 'Finance',
        phone: '+91-9876543214',
        branchId: mainBranch.id,
        isActive: true,
      },
    })
    results.counselors++

    const viewerUser = await db.counselor.upsert({
      where: { email: 'vikram.singh@eduglobal.com' },
      update: {},
      create: {
        email: 'vikram.singh@eduglobal.com',
        password: await hashPassword('password123'),
        name: 'Vikram Singh',
        role: 'Viewer',
        phone: '+91-9876543215',
        branchId: delhiBranch.id,
        isActive: true,
      },
    })
    results.counselors++

    // ========== UNIVERSITIES ==========
    const universities = [
      {
        id: 'uni_oxford',
        name: 'University of Oxford',
        country: 'United Kingdom',
        city: 'Oxford',
        ranking: 1,
        rankingSource: 'QS World Rankings 2025',
        website: 'https://www.ox.ac.uk',
        partnershipStatus: 'Premium Partner',
        contactPerson: 'International Admissions Office',
        contactEmail: 'international@ox.ac.uk',
        commissionType: 'Percentage',
        commissionValue: 15,
      },
      {
        id: 'uni_melbourne',
        name: 'University of Melbourne',
        country: 'Australia',
        city: 'Melbourne',
        ranking: 14,
        rankingSource: 'QS World Rankings 2025',
        website: 'https://www.unimelb.edu.au',
        partnershipStatus: 'Tier 1 Partner',
        contactPerson: 'Sarah Mitchell',
        contactEmail: 'admissions@unimelb.edu.au',
        commissionType: 'Fixed',
        commissionValue: 2000,
      },
      {
        id: 'uni_toronto',
        name: 'University of Toronto',
        country: 'Canada',
        city: 'Toronto',
        ranking: 21,
        rankingSource: 'QS World Rankings 2025',
        website: 'https://www.utoronto.ca',
        partnershipStatus: 'Tier 1 Partner',
        contactPerson: 'David Chen',
        contactEmail: 'intl.admissions@utoronto.ca',
        commissionType: 'Percentage',
        commissionValue: 12,
      },
      {
        id: 'uni_mit',
        name: 'Massachusetts Institute of Technology',
        country: 'United States',
        city: 'Cambridge',
        ranking: 1,
        rankingSource: 'QS World Rankings 2025',
        website: 'https://www.mit.edu',
        partnershipStatus: 'None',
        contactPerson: 'Admissions Office',
        contactEmail: 'admissions@mit.edu',
      },
      {
        id: 'uni_nus',
        name: 'National University of Singapore',
        country: 'Singapore',
        city: 'Singapore',
        ranking: 8,
        rankingSource: 'QS World Rankings 2025',
        website: 'https://www.nus.edu.sg',
        partnershipStatus: 'Tier 2 Partner',
        contactPerson: 'International Relations',
        contactEmail: 'intl@nus.edu.sg',
        commissionType: 'Fixed',
        commissionValue: 1500,
      },
      {
        id: 'uni_munich',
        name: 'Technical University of Munich',
        country: 'Germany',
        city: 'Munich',
        ranking: 28,
        rankingSource: 'QS World Rankings 2025',
        website: 'https://www.tum.de',
        partnershipStatus: 'Tier 2 Partner',
        contactPerson: 'Student Services',
        contactEmail: 'international@tum.de',
        commissionType: 'Fixed',
        commissionValue: 1000,
      },
    ]

    for (const uni of universities) {
      await db.university.upsert({
        where: { id: uni.id },
        update: {},
        create: uni,
      })
      results.universities++
    }

    // ========== COURSES ==========
    const courses = [
      { universityId: 'uni_oxford', name: 'MSc Computer Science', level: 'Masters', duration: '1 year', tuitionFeeInternational: 38900, currency: 'GBP', intakeMonths: 'Sep,Jan', scholarshipAvailable: true },
      { universityId: 'uni_oxford', name: 'MBA', level: 'Masters', duration: '1 year', tuitionFeeInternational: 63400, currency: 'GBP', intakeMonths: 'Oct', scholarshipAvailable: true },
      { universityId: 'uni_oxford', name: 'BSc Engineering', level: 'Bachelors', duration: '4 years', tuitionFeeInternational: 35500, currency: 'GBP', intakeMonths: 'Oct', scholarshipAvailable: false },
      { universityId: 'uni_melbourne', name: 'Master of Data Science', level: 'Masters', duration: '2 years', tuitionFeeInternational: 47000, currency: 'AUD', intakeMonths: 'Feb,Jul', scholarshipAvailable: true },
      { universityId: 'uni_melbourne', name: 'Bachelor of Commerce', level: 'Bachelors', duration: '3 years', tuitionFeeInternational: 44000, currency: 'AUD', intakeMonths: 'Feb,Jul', scholarshipAvailable: true },
      { universityId: 'uni_toronto', name: 'Master of Engineering', level: 'Masters', duration: '2 years', tuitionFeeInternational: 58000, currency: 'CAD', intakeMonths: 'Sep,Jan', scholarshipAvailable: true },
      { universityId: 'uni_toronto', name: 'BSc Computer Science', level: 'Bachelors', duration: '4 years', tuitionFeeInternational: 60000, currency: 'CAD', intakeMonths: 'Sep', scholarshipAvailable: false },
      { universityId: 'uni_nus', name: 'MSc Business Analytics', level: 'Masters', duration: '1.5 years', tuitionFeeInternational: 52500, currency: 'SGD', intakeMonths: 'Aug,Jan', scholarshipAvailable: true },
      { universityId: 'uni_nus', name: 'Bachelor of Engineering', level: 'Bachelors', duration: '4 years', tuitionFeeInternational: 29350, currency: 'SGD', intakeMonths: 'Aug', scholarshipAvailable: true },
      { universityId: 'uni_munich', name: 'MSc Informatics', level: 'Masters', duration: '2 years', tuitionFeeInternational: 258, currency: 'EUR', intakeMonths: 'Oct,Apr', scholarshipAvailable: true },
      { universityId: 'uni_munich', name: 'BSc Physics', level: 'Bachelors', duration: '3 years', tuitionFeeInternational: 258, currency: 'EUR', intakeMonths: 'Oct', scholarshipAvailable: false },
    ]

    for (const course of courses) {
      await db.course.upsert({
        where: { id: `course_${course.universityId}_${course.name.replace(/\s/g, '_').toLowerCase()}` },
        update: {},
        create: {
          id: `course_${course.universityId}_${course.name.replace(/\s/g, '_').toLowerCase()}`,
          ...course,
        },
      })
      results.courses++
    }

    // ========== LEADS ==========
    const leads = [
      { id: 'lead_1', firstName: 'Arjun', lastName: 'Mehta', email: 'arjun.mehta@gmail.com', phone: '+91-9988776655', source: 'Website', status: 'New', counselorId: seniorCounselor.id, branchId: mainBranch.id, followUpDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), notes: 'Interested in UK universities for MS Computer Science' },
      { id: 'lead_2', firstName: 'Sneha', lastName: 'Reddy', email: 'sneha.r@yahoo.com', phone: '+91-8877665544', source: 'Referral', referralName: 'Arjun Mehta', status: 'Contacted', counselorId: counselor1.id, branchId: mainBranch.id, followUpDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000), notes: 'Looking for MBA options in Australia' },
      { id: 'lead_3', firstName: 'Karthik', lastName: 'Iyer', email: 'karthik.iyer@outlook.com', phone: '+91-7766554433', source: 'Walk-in', status: 'Follow-up', counselorId: counselor2.id, branchId: delhiBranch.id, followUpDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), notes: 'Wants to study Engineering in Germany. Strong academic background.' },
      { id: 'lead_4', firstName: 'Pooja', lastName: 'Gupta', email: 'pooja.gupta@gmail.com', phone: '+91-6655443322', source: 'Social Media', utmSource: 'instagram', utmCampaign: 'study_abroad_2025', status: 'Interested', counselorId: seniorCounselor.id, branchId: mainBranch.id, notes: 'Interested in data science programs in Singapore and Canada' },
      { id: 'lead_5', firstName: 'Rohan', lastName: 'Das', email: 'rohan.das@gmail.com', phone: '+91-5544332211', source: 'Education Fair', status: 'New', counselorId: counselor1.id, branchId: mainBranch.id, followUpDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), notes: 'Met at Delhi education fair. Interested in Canadian universities.' },
      { id: 'lead_6', firstName: 'Divya', lastName: 'Nair', email: 'divya.nair@hotmail.com', phone: '+91-4433221100', source: 'Website', status: 'Contacted', counselorId: counselor2.id, branchId: delhiBranch.id, followUpDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000), notes: 'Looking for undergraduate programs in UK. Parents want Oxford.' },
      { id: 'lead_7', firstName: 'Aditya', lastName: 'Kulkarni', email: 'aditya.k@gmail.com', phone: '+91-3322110099', source: 'Walk-in', status: 'Dropped', droppedReason: 'Decided to study locally', counselorId: counselor1.id, branchId: mainBranch.id },
      { id: 'lead_8', firstName: 'Meghna', lastName: 'Bose', email: 'meghna.bose@gmail.com', phone: '+91-2211009988', source: 'Referral', referralName: 'Priya Sharma', status: 'Converted', convertedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), counselorId: seniorCounselor.id, branchId: mainBranch.id, notes: 'Converted to student. Applying to University of Melbourne.' },
    ]

    for (const lead of leads) {
      await db.lead.upsert({
        where: { id: lead.id },
        update: {},
        create: lead,
      })
      results.leads++
    }

    // ========== STUDENTS ==========
    const students = [
      {
        id: 'student_1',
        leadId: 'lead_8',
        firstName: 'Meghna',
        lastName: 'Bose',
        email: 'meghna.bose@gmail.com',
        phone: '+91-2211009988',
        dateOfBirth: new Date('2000-05-15'),
        gender: 'Female',
        nationality: 'Indian',
        city: 'Kolkata',
        state: 'West Bengal',
        country: 'India',
        preferredCountries: 'Australia',
        preferredCourses: 'Masters',
        budgetRange: '20-30 Lacs INR',
        counselorId: seniorCounselor.id,
        branchId: mainBranch.id,
        status: 'Active',
      },
      {
        id: 'student_2',
        firstName: 'Nikhil',
        lastName: 'Chopra',
        email: 'nikhil.chopra@gmail.com',
        phone: '+91-9988771122',
        dateOfBirth: new Date('1999-11-20'),
        gender: 'Male',
        nationality: 'Indian',
        city: 'Mumbai',
        state: 'Maharashtra',
        country: 'India',
        preferredCountries: 'UK,Canada',
        preferredCourses: 'Masters',
        budgetRange: '30-40 Lacs INR',
        counselorId: counselor1.id,
        branchId: mainBranch.id,
        status: 'Active',
      },
      {
        id: 'student_3',
        firstName: 'Ishita',
        lastName: 'Joshi',
        email: 'ishita.joshi@gmail.com',
        phone: '+91-8877662233',
        dateOfBirth: new Date('2001-03-08'),
        gender: 'Female',
        nationality: 'Indian',
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India',
        preferredCountries: 'Singapore,Germany',
        preferredCourses: 'Bachelors',
        budgetRange: '15-25 Lacs INR',
        counselorId: counselor2.id,
        branchId: delhiBranch.id,
        status: 'Active',
      },
    ]

    for (const student of students) {
      await db.student.upsert({
        where: { id: student.id },
        update: {},
        create: student,
      })
      results.students++
    }

    // ========== TASKS ==========
    const tasks = [
      {
        id: 'task_1',
        title: 'Follow up with Arjun Mehta regarding UK applications',
        description: 'Send information pack about Oxford and other UK universities. Schedule a counseling session.',
        counselorId: seniorCounselor.id,
        createdBy: admin.id,
        studentId: null,
        priority: 'High',
        status: 'Pending',
        dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        type: 'Follow-up',
      },
      {
        id: 'task_2',
        title: 'Prepare Meghna\'s application for University of Melbourne',
        description: 'Review documents, write SOP draft, and prepare application package for Master of Data Science.',
        counselorId: seniorCounselor.id,
        createdBy: admin.id,
        studentId: 'student_1',
        priority: 'Urgent',
        status: 'In Progress',
        dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        type: 'Application',
      },
      {
        id: 'task_3',
        title: 'Verify Nikhil\'s transcripts',
        description: 'Collect and verify all academic transcripts from Nikhil\'s undergraduate degree.',
        counselorId: counselor1.id,
        createdBy: seniorCounselor.id,
        studentId: 'student_2',
        priority: 'Medium',
        status: 'Pending',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        type: 'Document Collection',
      },
      {
        id: 'task_4',
        title: 'Schedule IELTS coaching for Ishita',
        description: 'Find and recommend an IELTS coaching center in Delhi for Ishita. Book a demo class.',
        counselorId: counselor2.id,
        createdBy: seniorCounselor.id,
        studentId: 'student_3',
        priority: 'Medium',
        status: 'Pending',
        dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        type: 'Follow-up',
      },
      {
        id: 'task_5',
        title: 'Review monthly lead conversion report',
        description: 'Compile and review the lead conversion metrics for this month. Present findings to management.',
        counselorId: admin.id,
        createdBy: admin.id,
        priority: 'Low',
        status: 'Completed',
        dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        completedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        type: 'Report',
      },
    ]

    for (const task of tasks) {
      await db.task.upsert({
        where: { id: task.id },
        update: {},
        create: task,
      })
      results.tasks++
    }

    return {
      success: true,
      message: 'Database seeded successfully with sample data.',
      data: results,
    }
  } catch (error) {
    console.error('Seed error:', error)
    return {
      success: false,
      message: `Failed to seed database: ${error instanceof Error ? error.message : 'Unknown error'}`,
    }
  }
}

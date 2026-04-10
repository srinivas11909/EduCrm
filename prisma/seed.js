const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

// Helper function to hash passwords
async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

async function main() {
  console.log("🌱 Starting database seed...");

  // Clear existing data (but preserve admin user)
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.savedFilter.deleteMany();
  await prisma.dripStep.deleteMany();
  await prisma.dripSequence.deleteMany();
  await prisma.eventUniversity.deleteMany();
  await prisma.eventRegistration.deleteMany();
  await prisma.event.deleteMany();
  await prisma.commission.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.applicationNote.deleteMany();
  await prisma.application.deleteMany();
  await prisma.testScore.deleteMany();
  await prisma.academicHistory.deleteMany();
  await prisma.document.deleteMany();
  await prisma.communication.deleteMany();
  await prisma.task.deleteMany();
  await prisma.course.deleteMany();
  await prisma.university.deleteMany();
  await prisma.student.deleteMany();
  await prisma.lead.deleteMany();
  // Delete counselors except admin
  await prisma.counselor.deleteMany({
    where: { email: { not: 'admin@crm.com' } }
  });
  await prisma.branch.deleteMany();

  console.log("✓ Cleared existing data");

  // ==================== Create Branches ====================
  const branch1 = await prisma.branch.create({
    data: {
      name: "Mumbai Branch",
      address: "123 Business Park, Bandra",
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
      phone: "+91-22-1234-5678",
      email: "mumbai@educrm.com",
      isActive: true,
    },
  });

  const branch2 = await prisma.branch.create({
    data: {
      name: "Delhi Branch",
      address: "456 Tech Hub, Gurgaon",
      city: "Delhi",
      state: "Delhi",
      country: "India",
      phone: "+91-11-9876-5432",
      email: "delhi@educrm.com",
      isActive: true,
    },
  });

  const branch3 = await prisma.branch.create({
    data: {
      name: "Bangalore Branch",
      address: "789 Innovation Center, Whitefield",
      city: "Bangalore",
      state: "Karnataka",
      country: "India",
      phone: "+91-80-5555-6666",
      email: "bangalore@educrm.com",
      isActive: true,
    },
  });

  console.log("✓ Created branches");

  // ==================== Create Counselors ====================
  const hashedPassword1 = await hashPassword("rajesh123");
  const counselor1 = await prisma.counselor.create({
    data: {
      email: "rajesh@educrm.com",
      password: hashedPassword1,
      name: "Rajesh Kumar",
      role: "Counselor",
      phone: "+91-98765-43210",
      branchId: branch1.id,
      isActive: true,
    },
  });

  const hashedPassword2 = await hashPassword("priya123");
  const counselor2 = await prisma.counselor.create({
    data: {
      email: "priya@educrm.com",
      password: hashedPassword2,
      name: "Priya Sharma",
      role: "Counselor",
      phone: "+91-98765-43211",
      branchId: branch1.id,
      isActive: true,
    },
  });

  const hashedPassword3 = await hashPassword("amit123");
  const counselor3 = await prisma.counselor.create({
    data: {
      email: "amit@educrm.com",
      password: hashedPassword3,
      name: "Amit Patel",
      role: "Counselor",
      phone: "+91-98765-43212",
      branchId: branch2.id,
      isActive: true,
    },
  });

  console.log("✓ Created counselors");

  // ==================== Create Leads ====================
  const lead1 = await prisma.lead.create({
    data: {
      firstName: "Aarav",
      lastName: "Singh",
      email: "aarav.singh@email.com",
      phone: "+91-9876543210",
      source: "Walk-in",
      status: "Interested",
      counselorId: counselor1.id,
      branchId: branch1.id,
      followUpDate: new Date("2026-04-20"),
    },
  });

  const lead2 = await prisma.lead.create({
    data: {
      firstName: "Deepika",
      lastName: "Gupta",
      email: "deepika.gupta@email.com",
      phone: "+91-9876543211",
      source: "Online",
      utmSource: "google",
      utmCampaign: "study_abroad",
      status: "Qualified",
      counselorId: counselor1.id,
      branchId: branch1.id,
      followUpDate: new Date("2026-04-15"),
    },
  });

  const lead3 = await prisma.lead.create({
    data: {
      firstName: "Vikram",
      lastName: "Desai",
      email: "vikram.desai@email.com",
      phone: "+91-9876543212",
      source: "Referral",
      referralName: "Aarav Singh",
      status: "New",
      counselorId: counselor3.id,
      branchId: branch2.id,
    },
  });

  console.log("✓ Created leads");

  // ==================== Create Students ====================
  const student1 = await prisma.student.create({
    data: {
      leadId: lead1.id,
      firstName: "Aarav",
      lastName: "Singh",
      email: "aarav.singh@email.com",
      phone: "+91-9876543210",
      dateOfBirth: new Date("2004-05-15"),
      gender: "Male",
      nationality: "Indian",
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
      branchId: branch1.id,
      counselorId: counselor1.id,
      preferredCountries: "USA,UK,Canada",
      preferredCourses: "Computer Science,Data Science",
      budgetRange: "50-100 USD",
      status: "Active",
    },
  });

  const student2 = await prisma.student.create({
    data: {
      leadId: lead2.id,
      firstName: "Deepika",
      lastName: "Gupta",
      email: "deepika.gupta@email.com",
      phone: "+91-9876543211",
      dateOfBirth: new Date("2003-08-22"),
      gender: "Female",
      nationality: "Indian",
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
      branchId: branch1.id,
      counselorId: counselor1.id,
      preferredCountries: "UK,Australia",
      preferredCourses: "Business Administration,Finance",
      budgetRange: "40-80 USD",
      status: "Active",
    },
  });

  const student3 = await prisma.student.create({
    data: {
      firstName: "Ishita",
      lastName: "Nair",
      email: "ishita.nair@email.com",
      phone: "+91-9876543213",
      dateOfBirth: new Date("2005-01-10"),
      gender: "Female",
      nationality: "Indian",
      city: "Delhi",
      state: "Delhi",
      country: "India",
      branchId: branch2.id,
      counselorId: counselor3.id,
      preferredCountries: "USA,Canada",
      preferredCourses: "Engineering,Technology",
      budgetRange: "60-120 USD",
      status: "Active",
    },
  });

  console.log("✓ Created students");

  // ==================== Create Academic History ====================
  await prisma.academicHistory.create({
    data: {
      studentId: student1.id,
      level: "10th",
      institution: "St. Xavier's School, Mumbai",
      board: "ICSE",
      percentage: 92.5,
      endDate: new Date("2022-05-01"),
    },
  });

  await prisma.academicHistory.create({
    data: {
      studentId: student1.id,
      level: "12th",
      institution: "St. Xavier's School, Mumbai",
      board: "ICSE",
      percentage: 94.0,
      endDate: new Date("2024-05-01"),
    },
  });

  console.log("✓ Created academic history");

  // ==================== Create Test Scores ====================
  await prisma.testScore.create({
    data: {
      studentId: student1.id,
      testType: "IELTS",
      overallScore: 7.5,
      readingScore: 8.0,
      writingScore: 7.0,
      listeningScore: 7.5,
      speakingScore: 7.0,
      testDate: new Date("2025-12-01"),
      expiryDate: new Date("2027-12-01"),
    },
  });

  await prisma.testScore.create({
    data: {
      studentId: student2.id,
      testType: "TOEFL",
      overallScore: 95,
      readingScore: 28,
      writingScore: 25,
      listeningScore: 27,
      speakingScore: 28,
      testDate: new Date("2026-02-15"),
      expiryDate: new Date("2028-02-15"),
    },
  });

  await prisma.testScore.create({
    data: {
      studentId: student1.id,
      testType: "GRE",
      overallScore: 320,
      quantitativeScore: 165,
      verbalScore: 155,
      testDate: new Date("2026-01-20"),
      expiryDate: new Date("2029-01-20"),
    },
  });

  console.log("✓ Created test scores");

  // ==================== Create Universities ====================
  const uni1 = await prisma.university.create({
    data: {
      name: "Harvard University",
      country: "USA",
      city: "Cambridge",
      ranking: 1,
      rankingSource: "QS World Rankings",
      website: "https://www.harvard.edu",
      partnershipStatus: "Active",
      contactPerson: "Dr. John Smith",
      contactEmail: "admissions@harvard.edu",
      contactPhone: "+1-617-495-1000",
      commissionType: "Percentage",
      commissionValue: 15,
      isActive: true,
    },
  });

  const uni2 = await prisma.university.create({
    data: {
      name: "University of Oxford",
      country: "UK",
      city: "Oxford",
      ranking: 3,
      rankingSource: "QS World Rankings",
      website: "https://www.ox.ac.uk",
      partnershipStatus: "Active",
      contactPerson: "Prof. Sarah Johnson",
      contactEmail: "admissions@ox.ac.uk",
      contactPhone: "+44-1865-270000",
      commissionType: "Percentage",
      commissionValue: 12,
      isActive: true,
    },
  });

  const uni3 = await prisma.university.create({
    data: {
      name: "University of Toronto",
      country: "Canada",
      city: "Toronto",
      ranking: 26,
      rankingSource: "QS World Rankings",
      website: "https://www.utoronto.ca",
      partnershipStatus: "Pending",
      contactPerson: "Dr. Michael Chen",
      contactEmail: "admissions@utoronto.ca",
      contactPhone: "+1-416-978-2011",
      commissionType: "Flat",
      commissionValue: 5000,
      isActive: true,
    },
  });

  const uni4 = await prisma.university.create({
    data: {
      name: "University of Melbourne",
      country: "Australia",
      city: "Melbourne",
      ranking: 37,
      rankingSource: "QS World Rankings",
      website: "https://www.unimelb.edu.au",
      partnershipStatus: "Active",
      contactPerson: "Emma Wilson",
      contactEmail: "admissions@unimelb.edu.au",
      contactPhone: "+61-3-8344-0123",
      commissionType: "Percentage",
      commissionValue: 10,
      isActive: true,
    },
  });

  console.log("✓ Created universities");

  // ==================== Create Courses ====================
  const course1 = await prisma.course.create({
    data: {
      universityId: uni1.id,
      name: "Computer Science MSc",
      level: "Master's",
      duration: "2 years",
      intakeMonths: "January, September",
      tuitionFeeInternational: 75000,
      currency: "USD",
      eligibility: "Bachelor's degree in CS or related field",
      scholarshipAvailable: true,
      description: "Advanced graduate program in computer science",
      isActive: true,
    },
  });

  const course2 = await prisma.course.create({
    data: {
      universityId: uni2.id,
      name: "Business Administration MBA",
      level: "Master's",
      duration: "2 years",
      intakeMonths: "September",
      tuitionFeeInternational: 85000,
      currency: "USD",
      eligibility: "Bachelor's degree with 5+ years work experience",
      scholarshipAvailable: true,
      description: "Premier MBA program with global recognition",
      isActive: true,
    },
  });

  const course3 = await prisma.course.create({
    data: {
      universityId: uni3.id,
      name: "Data Science MSc",
      level: "Master's",
      duration: "2 years",
      intakeMonths: "January, September",
      tuitionFeeInternational: 50000,
      currency: "USD",
      eligibility: "Bachelor's degree with strong math background",
      scholarshipAvailable: true,
      description: "Graduate program focusing on data analytics and machine learning",
      isActive: true,
    },
  });

  const course4 = await prisma.course.create({
    data: {
      universityId: uni4.id,
      name: "Engineering Ph.D.",
      level: "Doctorate",
      duration: "3-4 years",
      intakeMonths: "February, July",
      tuitionFeeInternational: 35000,
      currency: "USD",
      eligibility: "Master's degree in Engineering",
      scholarshipAvailable: true,
      description: "Research-focused doctoral program in engineering disciplines",
      isActive: true,
    },
  });

  console.log("✓ Created courses");

  // ==================== Create Applications ====================
  const app1 = await prisma.application.create({
    data: {
      studentId: student1.id,
      universityId: uni1.id,
      courseId: course1.id,
      stage: "Applied",
      appliedDate: new Date("2026-03-01"),
      deadline: new Date("2026-05-15"),
      status: "Active",
    },
  });

  const app2 = await prisma.application.create({
    data: {
      studentId: student1.id,
      universityId: uni3.id,
      courseId: course3.id,
      stage: "Shortlisted",
      appliedDate: new Date("2026-02-15"),
      deadline: new Date("2026-06-30"),
      status: "Active",
    },
  });

  const app3 = await prisma.application.create({
    data: {
      studentId: student2.id,
      universityId: uni2.id,
      courseId: course2.id,
      stage: "Interview",
      appliedDate: new Date("2026-01-20"),
      deadline: new Date("2026-04-30"),
      status: "Active",
    },
  });

  const app4 = await prisma.application.create({
    data: {
      studentId: student3.id,
      universityId: uni1.id,
      courseId: course1.id,
      stage: "Shortlisting",
      appliedDate: new Date("2026-03-10"),
      deadline: new Date("2026-07-10"),
      status: "Active",
    },
  });

  console.log("✓ Created applications");

  // ==================== Create Application Notes ====================
  await prisma.applicationNote.create({
    data: {
      applicationId: app1.id,
      content: "Strong academic background. Interview scheduled for April 20th.",
      addedBy: counselor1.id,
    },
  });

  await prisma.applicationNote.create({
    data: {
      applicationId: app2.id,
      content: "Excellent test scores. Waiting for response.",
      addedBy: counselor1.id,
    },
  });

  console.log("✓ Created application notes");

  // ==================== Create Documents ====================
  await prisma.document.create({
    data: {
      studentId: student1.id,
      type: "Passport",
      name: "Aarav Singh Passport",
      status: "Uploaded",
      expiryDate: new Date("2034-05-20"),
    },
  });

  await prisma.document.create({
    data: {
      studentId: student1.id,
      type: "Statement of Purpose",
      name: "SOP for Harvard",
      status: "Uploaded",
    },
  });

  await prisma.document.create({
    data: {
      studentId: student1.id,
      type: "Recommendation Letter",
      name: "LOR from School Principal",
      status: "Pending",
    },
  });

  console.log("✓ Created documents");

  // ==================== Create Communications ====================
  await prisma.communication.create({
    data: {
      studentId: student1.id,
      counselorId: counselor1.id,
      type: "Call",
      direction: "Outbound",
      subject: "Application follow-up",
      content: "Discussed the application timeline and university preferences.",
      duration: 30,
      status: "Completed",
    },
  });

  await prisma.communication.create({
    data: {
      leadId: lead1.id,
      counselorId: counselor1.id,
      type: "Email",
      direction: "Outbound",
      subject: "Study Abroad Program Overview",
      content: "Sent overview of international study programs.",
      status: "Completed",
    },
  });

  console.log("✓ Created communications");

  // ==================== Create Payments ====================
  await prisma.payment.create({
    data: {
      studentId: student1.id,
      type: "Registration Fee",
      amount: 5000,
      currency: "INR",
      status: "Paid",
      dueDate: new Date("2026-03-31"),
      paidDate: new Date("2026-03-25"),
      paidAmount: 5000,
    },
  });

  await prisma.payment.create({
    data: {
      studentId: student2.id,
      type: "Counseling Fee",
      amount: 15000,
      currency: "INR",
      status: "Pending",
      dueDate: new Date("2026-04-15"),
    },
  });

  console.log("✓ Created payments");

  // ==================== Create Commissions ====================
  await prisma.commission.create({
    data: {
      applicationId: app1.id,
      universityId: uni1.id,
      studentId: student1.id,
      commissionType: "Percentage",
      expectedAmount: 11250,
      currency: "USD",
      status: "Expected",
      expectedDate: new Date("2026-07-01"),
    },
  });

  await prisma.commission.create({
    data: {
      applicationId: app2.id,
      universityId: uni3.id,
      studentId: student1.id,
      commissionType: "Flat",
      expectedAmount: 5000,
      currency: "USD",
      status: "Expected",
      expectedDate: new Date("2026-08-01"),
    },
  });

  console.log("✓ Created commissions");

  // ==================== Create Tasks ====================
  await prisma.task.create({
    data: {
      title: "Follow up with Aarav for visa documents",
      description: "Collect required visa documents from student",
      studentId: student1.id,
      counselorId: counselor1.id,
      createdBy: counselor1.id,
      priority: "High",
      status: "Pending",
      type: "Application",
      dueDate: new Date("2026-04-25"),
    },
  });

  await prisma.task.create({
    data: {
      title: "Prepare Deepika's scholarship application",
      description: "Submit scholarship application to universities",
      studentId: student2.id,
      counselorId: counselor1.id,
      createdBy: counselor1.id,
      priority: "Medium",
      status: "In Progress",
      type: "Documentation",
      dueDate: new Date("2026-05-01"),
    },
  });

  console.log("✓ Created tasks");

  // ==================== Create Events ====================
  const event1 = await prisma.event.create({
    data: {
      title: "US University Fair 2026",
      description: "Meet representatives from top US universities",
      type: "Fair",
      startDate: new Date("2026-05-10T10:00:00Z"),
      endDate: new Date("2026-05-10T17:00:00Z"),
      location: "Mumbai Convention Center",
      branchId: branch1.id,
      maxAttendees: 500,
      status: "Upcoming",
      createdBy: counselor1.id,
    },
  });

  const event2 = await prisma.event.create({
    data: {
      title: "IELTS Preparation Webinar",
      description: "Learn tips and tricks for IELTS exam",
      type: "Webinar",
      startDate: new Date("2026-04-22T18:00:00Z"),
      endDate: new Date("2026-04-22T19:30:00Z"),
      meetingLink: "https://zoom.us/webinar/exam-prep",
      branchId: branch1.id,
      status: "Upcoming",
      createdBy: counselor1.id,
    },
  });

  console.log("✓ Created events");

  // ==================== Create Event Registrations ====================
  await prisma.eventRegistration.create({
    data: {
      eventId: event1.id,
      firstName: "Aarav",
      lastName: "Singh",
      email: "aarav.singh@email.com",
      phone: "+91-9876543210",
      leadSource: "Email",
      attended: false,
    },
  });

  await prisma.eventRegistration.create({
    data: {
      eventId: event1.id,
      firstName: "Deepika",
      lastName: "Gupta",
      email: "deepika.gupta@email.com",
      phone: "+91-9876543211",
      leadSource: "Walk-in",
      attended: false,
    },
  });

  console.log("✓ Created event registrations");

  // ==================== Create Event-University Links ====================
  await prisma.eventUniversity.create({
    data: {
      eventId: event1.id,
      universityId: uni1.id,
    },
  });

  await prisma.eventUniversity.create({
    data: {
      eventId: event1.id,
      universityId: uni2.id,
    },
  });

  console.log("✓ Created event-university links");

  // ==================== Create Drip Sequences ====================
  const sequence1 = await prisma.dripSequence.create({
    data: {
      name: "Lead Nurturing Sequence",
      triggerStatus: "New",
      isActive: true,
    },
  });

  console.log("✓ Created drip sequences");

  // ==================== Create Drip Steps ====================
  await prisma.dripStep.create({
    data: {
      sequenceId: sequence1.id,
      order: 1,
      type: "Email",
      subject: "Welcome to EduCRM",
      content: "Welcome email for new leads",
      delayHours: 0,
    },
  });

  await prisma.dripStep.create({
    data: {
      sequenceId: sequence1.id,
      order: 2,
      type: "Email",
      subject: "Your Study Abroad Journey Starts Here",
      content: "Follow-up email about study abroad options",
      delayHours: 24,
    },
  });

  console.log("✓ Created drip steps");

  console.log("✅ Database seeding completed successfully!");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("❌ Seeding error:", e);
    await prisma.$disconnect();
    process.exit(1);
  });

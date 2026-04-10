const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function createAdminUser() {
  try {
    console.log("🔐 Creating admin super user...");

    // Hash the password
    const hashedPassword = await bcrypt.hash("admin123", 10);

    // Check if admin already exists
    const existingAdmin = await prisma.counselor.findUnique({
      where: { email: "admin@crm.com" },
    });

    if (existingAdmin) {
      console.log("⚠️  Admin user already exists!");
      console.log(`Email: ${existingAdmin.email}`);
      console.log(`Name: ${existingAdmin.name}`);
      console.log(`Role: ${existingAdmin.role}`);
      return;
    }

    // Create admin without a branch (global admin)
    const admin = await prisma.counselor.create({
      data: {
        email: "admin@crm.com",
        password: hashedPassword,
        name: "System Administrator",
        role: "Admin",
        phone: "+91-9999-999999",
        isActive: true,
      },
    });

    console.log("✅ Admin super user created successfully!");
    console.log(`\n📋 Admin Credentials:`);
    console.log(`   Email: ${admin.email}`);
    console.log(`   Password: admin123`);
    console.log(`   Role: ${admin.role}`);
    console.log(`   ID: ${admin.id}`);
  } catch (error) {
    console.error("❌ Error creating admin user:", error);
  } finally {
    await prisma.$disconnect();
  }
}

createAdminUser();

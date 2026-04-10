// Prisma Configuration
// Connection URL is read from DATABASE_URL environment variable

export default {
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
}

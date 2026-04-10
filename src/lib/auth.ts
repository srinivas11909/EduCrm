import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'edu-crm-secret-key-change-in-production'
const JWT_EXPIRES_IN = '7d'

export interface TokenPayload {
  id: string
  email: string
  name: string
  role: string
  branchId: string | null
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10)
  return bcrypt.hash(password, salt)
}

export async function comparePassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword)
}

export function generateToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload
  } catch {
    return null
  }
}

export const ROLES = ['Admin', 'Senior Counselor', 'Counselor', 'Finance', 'Viewer'] as const
export type Role = (typeof ROLES)[number]

export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Follow-up',
  'Interested',
  'Not Interested',
  'Converted',
  'Dropped',
] as const

export const APPLICATION_STAGES = [
  'Shortlisting',
  'Preparing Documents',
  'Applied',
  'Offer Received',
  'Visa Processing',
  'Enrolled',
  'Rejected',
  'Withdrawn',
] as const

export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed', 'Overdue', 'Cancelled'] as const

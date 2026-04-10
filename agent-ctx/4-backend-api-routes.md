# Task 4: Backend API Routes — All 10 Modules + Additional

## Status: ✅ Completed

## Summary
Created **48 API route files** covering all 10 modules of the Educational Consultancy CRM plus additional utility endpoints. All routes follow the authentication pattern using `authenticate()` from `@/lib/auth-middleware`, implement proper branch scoping, pagination, error handling, and audit logging.

## Files Created (48 total)

### Module 1: Lead Management (4 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/leads/route.ts` | GET, POST | List leads with filters (status, source, counselorId, search, branchId, page, limit); Create lead with duplicate check (email+phone), auto-assign to counselor with fewest leads via round-robin |
| `src/app/api/leads/[id]/route.ts` | GET, PUT, DELETE | Get lead with communications; Update status/notes/followUpDate/counselorId; Soft delete (mark as Dropped); Auto-set convertedAt, audit logging |
| `src/app/api/leads/pipeline/route.ts` | GET | Pipeline summary with counts per status + counselor distribution breakdown |
| `src/app/api/leads/bulk-import/route.ts` | POST | CSV import via PapaParse, supports flexible column names, duplicate detection, round-robin counselor assignment, returns success/failure/duplicate counts |

### Module 2: Student Profile (7 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/students/route.ts` | GET, POST | List students with filters; Create student (from lead or new), auto-converts lead status on leadId |
| `src/app/api/students/[id]/route.ts` | GET, PUT, DELETE | Full student profile with all relations; Email uniqueness check on update; Branch scoping |
| `src/app/api/students/[id]/academics/route.ts` | GET, POST | List/create academic history records |
| `src/app/api/students/[id]/academics/[acid]/route.ts` | PUT, DELETE | Update/delete academic record with branch scoping via student |
| `src/app/api/students/[id]/tests/route.ts` | GET, POST | List/create test scores (IELTS, TOEFL, GRE, GMAT, etc.) |
| `src/app/api/students/[id]/tests/[tid]/route.ts` | PUT, DELETE | Update/delete test scores with branch scoping |
| `src/app/api/students/[id]/timeline/route.ts` | GET | Unified activity timeline merging communications, documents, applications, application notes, payments sorted by date |

### Module 3: Application Tracking (3 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/applications/route.ts` | GET, POST | List with filters (studentId, universityId, stage, status, search); Create with student validation |
| `src/app/api/applications/[id]/route.ts` | GET, PUT, DELETE | Full application with notes and commissions; Update stage/dates/offer letters; Withdraw on delete |
| `src/app/api/applications/[id]/notes/route.ts` | GET, POST | List/create application notes with author tracking |

### Module 4: University & Course Database (4 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/universities/route.ts` | GET, POST | List with filters (country, partnershipStatus, search, isActive); Create (Admin/Senior only) |
| `src/app/api/universities/[id]/route.ts` | GET, PUT, DELETE | Full university with courses and counts; Prevent delete with existing applications |
| `src/app/api/universities/[id]/courses/route.ts` | GET, POST | List/create courses for a university, filter by level |
| `src/app/api/courses/[id]/route.ts` | PUT, DELETE | Update/delete course; Prevent delete with existing applications |

### Module 5: Document Management (4 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/documents/route.ts` | GET | List documents with filters (studentId, type, status); Branch scoping |
| `src/app/api/documents/[id]/route.ts` | GET, PUT, DELETE | Get/update/delete; Auto-set reviewer info on approval/rejection |
| `src/app/api/students/[id]/documents/route.ts` | GET, POST | Student's documents; Upload with file metadata |
| `src/app/api/documents/bulk-download/[studentId]/route.ts` | GET | Return all student document URLs with total size for ZIP creation |

### Module 6: Communication Hub (2 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/communications/route.ts` | GET, POST | List with filters (studentId, leadId, type, direction, date range); Log communication with student/lead validation |
| `src/app/api/communications/[id]/route.ts` | GET, PUT, DELETE | Get/update/delete communication |

### Module 7: Finance & Commission (5 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/payments/route.ts` | GET, POST | List with filters; Create payment; Finance role has access to all branches |
| `src/app/api/payments/[id]/route.ts` | GET, PUT, DELETE | Auto-mark as paid with full amount on status change; Delete restricted to Admin/Finance |
| `src/app/api/commissions/route.ts` | GET | List with filters (universityId, studentId, status, date range) |
| `src/app/api/commissions/[id]/route.ts` | PUT | Update received amount; Auto-update status (Partial/Received); Auto-set received date |
| `src/app/api/finance/summary/route.ts` | GET | Full financial summary: payment aggregations by status/type, commission summary, outstanding payments, monthly revenue trend |

### Module 8: Tasks & Reminders (3 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/tasks/route.ts` | GET, POST | List with filters; Create task with notification to assigned counselor; Priority ordering |
| `src/app/api/tasks/[id]/route.ts` | GET, PUT, DELETE | Auto-set completedAt on status change; Support escalation |
| `src/app/api/tasks/overdue/route.ts` | GET | Find overdue tasks (past due date, not completed/cancelled); Auto-update status to Overdue; Include days overdue count |

### Module 9: Reports & Analytics (5 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/reports/lead-funnel/route.ts` | GET | Lead funnel by status, source distribution, conversion rate, monthly trends |
| `src/app/api/reports/counselor-performance/route.ts` | GET | Per-counselor stats: leads, conversions, communications, tasks, applications, enrolled count; Sorted by conversion rate |
| `src/app/api/reports/revenue/route.ts` | GET | Revenue by type, monthly revenue + commissions trend, revenue by counselor |
| `src/app/api/reports/country-popularity/route.ts` | GET | Country popularity from applications, course level distribution, top universities, student preferred countries |
| `src/app/api/reports/dashboard/route.ts` | GET | Full dashboard KPIs: totals, this month/last month comparisons, growth rates, pipeline, unread notifications |

### Module 10: Events & Webinars (4 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/events/route.ts` | GET, POST | List with filters; Create event with optional university links; Auto-set status based on date |
| `src/app/api/events/[id]/route.ts` | GET, PUT, DELETE | Full event with universities and registrations |
| `src/app/api/events/[id]/registrations/route.ts` | GET, POST | List registrations with attendance stats; Register with capacity check and duplicate prevention |
| `src/app/api/events/[id]/mark-attendance/route.ts` | PUT | Bulk mark attendance for array of registration objects |

### Additional Routes (8 files)
| File | Methods | Description |
|------|---------|-------------|
| `src/app/api/notifications/route.ts` | GET, POST | User's notifications with unread count; Create (Admin can send to others) |
| `src/app/api/notifications/[id]/read/route.ts` | PUT | Mark single notification as read |
| `src/app/api/notifications/read-all/route.ts` | PUT | Mark all user notifications as read |
| `src/app/api/audit-logs/route.ts` | GET | Audit logs with filters (entityType, entityId, userId, action, date range); Admin/Senior only |
| `src/app/api/branches/route.ts` | GET, POST | List branches with relation counts; Create (Admin only) |
| `src/app/api/branches/[id]/route.ts` | PUT, DELETE | Update/deactivate branch; Prevent delete with related records |
| `src/app/api/saved-filters/route.ts` | GET, POST | List user's saved filters; Create new saved filter (JSON stored as string) |
| `src/app/api/export/[module]/route.ts` | GET | Export data for 9 modules (leads, students, applications, universities, payments, commissions, tasks, communications, events) as JSON |

## Key Design Patterns
- **Authentication**: All routes use `authenticate()` from auth-middleware; check `instanceof NextResponse` pattern
- **Branch Scoping**: Non-admin/non-senior users automatically filtered to their branch
- **Pagination**: Standard `{ data, total, page, limit }` response format
- **Error Handling**: All routes wrapped in try/catch with proper HTTP status codes
- **Audit Logging**: Created/Updated/Deleted records logged to AuditLog table
- **Notifications**: Auto-created for lead assignment and task assignment
- **Auto-Status Updates**: Payment auto-marks paid, commission auto-detects full/partial receipt, tasks auto-set completedAt, overdue auto-update

## Lint Result
✅ 0 errors, 1 pre-existing warning (unrelated to new code)

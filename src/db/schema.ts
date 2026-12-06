import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// 1. Users table (Firebase authentication users)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  password: text('password'), // Local authentication password hash
  role: text('role').notNull().default('employee'), // 'admin', 'hr', 'employee'
  name: text('name'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 2. Employees profiles table
export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id), // Link to user account (can be null for pure records)
  employeeId: text('employee_id').notNull().unique(), // e.g. EMP001
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  department: text('department').notNull(), // HR, Engineering, Sales, Marketing, Operations
  designation: text('designation').notNull(),
  status: text('status').notNull().default('active'), // active, onboarding, offboarded
  joiningDate: text('joining_date').notNull(), // YYYY-MM-DD
  salary: integer('salary').notNull().default(0), // Monthly salary in USD/INR/local
  emergencyContactName: text('emergency_contact_name'),
  emergencyContactPhone: text('emergency_contact_phone'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 3. Attendance table
export const attendance = pgTable('attendance', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => employees.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  clockIn: text('clock_in'), // HH:MM:SS
  clockOut: text('clock_out'), // HH:MM:SS
  status: text('status').notNull().default('present'), // present, absent, late, half_day
  overtime: integer('overtime').notNull().default(0), // Overtime in minutes
  createdAt: timestamp('created_at').defaultNow(),
});

// 4. Leave applications table
export const leaves = pgTable('leaves', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => employees.id, { onDelete: 'cascade' })
    .notNull(),
  leaveType: text('leave_type').notNull(), // Annual, Sick, Casual, Maternity, Unpaid
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  endDate: text('end_date').notNull(), // YYYY-MM-DD
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // pending, approved, rejected
  approvedBy: integer('approved_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow(),
});

// 5. Payroll table
export const payroll = pgTable('payroll', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => employees.id, { onDelete: 'cascade' })
    .notNull(),
  month: text('month').notNull(), // YYYY-MM
  basicSalary: integer('basic_salary').notNull(),
  allowances: integer('allowances').notNull().default(0),
  deductions: integer('deductions').notNull().default(0),
  tax: integer('tax').notNull().default(0),
  netSalary: integer('net_salary').notNull(),
  status: text('status').notNull().default('unpaid'), // paid, unpaid
  createdAt: timestamp('created_at').defaultNow(),
});

// 6. Recruitment table (Job postings)
export const recruitment = pgTable('recruitment', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  department: text('department').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('open'), // open, closed
  createdAt: timestamp('created_at').defaultNow(),
});

// 7. Canditates table (Applicant Tracking System)
export const candidates = pgTable('candidates', {
  id: serial('id').primaryKey(),
  jobId: integer('job_id')
    .references(() => recruitment.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  resumeContent: text('resume_content'), // Saved resume text / uploaded summary
  aiScore: integer('ai_score'), // AI assigned candidate qualification score
  aiFeedback: text('ai_feedback'), // AI feedback response
  status: text('status').notNull().default('applied'), // applied, screening, interview_scheduled, offered, rejected
  interviewDate: text('interview_date'), // YYYY-MM-DD HH:MM
  createdAt: timestamp('created_at').defaultNow(),
});

// 8. Documents table (Contract, Government ID, Degrees)
export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => employees.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(), // e.g. Employment_Agreement.pdf
  type: text('type').notNull(), // Contract, ID, Degree, Certificate, Review, Other
  content: text('content'), // File raw content representation (base64 or reference URL simulator)
  createdAt: timestamp('created_at').defaultNow(),
});

// --- Relations ---

export const usersRelations = relations(users, ({ many }) => ({
  leavesApproved: many(leaves),
  employees: many(employees),
}));

export const employeesRelations = relations(employees, ({ one, many }) => ({
  user: one(users, {
    fields: [employees.userId],
    references: [users.id],
  }),
  attendance: many(attendance),
  leaves: many(leaves),
  payrolls: many(payroll),
  documents: many(documents),
}));

export const attendanceRelations = relations(attendance, ({ one }) => ({
  employee: one(employees, {
    fields: [attendance.employeeId],
    references: [employees.id],
  }),
}));

export const leavesRelations = relations(leaves, ({ one }) => ({
  employee: one(employees, {
    fields: [leaves.employeeId],
    references: [employees.id],
  }),
  approver: one(users, {
    fields: [leaves.approvedBy],
    references: [users.id],
  }),
}));

export const payrollRelations = relations(payroll, ({ one }) => ({
  employee: one(employees, {
    fields: [payroll.employeeId],
    references: [employees.id],
  }),
}));

export const recruitmentRelations = relations(recruitment, ({ many }) => ({
  candidates: many(candidates),
}));

export const candidatesRelations = relations(candidates, ({ one }) => ({
  job: one(recruitment, {
    fields: [candidates.jobId],
    references: [recruitment.id],
  }),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  employee: one(employees, {
    fields: [documents.employeeId],
    references: [employees.id],
  }),
}));

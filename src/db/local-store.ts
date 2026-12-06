import fs from 'fs';
import path from 'path';
import { hashPassword } from '../lib/auth-helpers.ts';

export interface LocalUser {
  id: number;
  uid: string;
  email: string;
  password: string | null;
  role: string;
  name: string | null;
  createdAt: string;
}

export interface LocalEmployee {
  id: number;
  userId: number | null;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  department: string;
  designation: string;
  status: string;
  joiningDate: string;
  salary: number;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  createdAt: string;
}

export interface LocalAttendance {
  id: number;
  employeeId: number;
  date: string;
  clockIn: string | null;
  clockOut: string | null;
  status: string;
  overtime: number;
  createdAt: string;
}

export interface LocalLeave {
  id: number;
  employeeId: number;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
  approvedBy: number | null;
  createdAt: string;
}

export interface LocalPayroll {
  id: number;
  employeeId: number;
  month: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  tax: number;
  netSalary: number;
  status: string;
  createdAt: string;
}

export interface LocalRecruitment {
  id: number;
  title: string;
  department: string;
  description: string;
  status: string;
  createdAt: string;
}

export interface LocalCandidate {
  id: number;
  jobId: number;
  name: string;
  email: string;
  resumeContent: string | null;
  aiScore: number | null;
  aiFeedback: string | null;
  status: string;
  interviewDate: string | null;
  createdAt: string;
}

export interface LocalDocument {
  id: number;
  employeeId: number;
  name: string;
  type: string;
  content: string | null;
  createdAt: string;
}

export interface LocalDatabase {
  nextIds: {
    users: number;
    employees: number;
    attendance: number;
    leaves: number;
    payroll: number;
    recruitment: number;
    candidates: number;
    documents: number;
  };
  users: LocalUser[];
  employees: LocalEmployee[];
  attendance: LocalAttendance[];
  leaves: LocalLeave[];
  payroll: LocalPayroll[];
  recruitment: LocalRecruitment[];
  candidates: LocalCandidate[];
  documents: LocalDocument[];
}

let usingLocalStore = false;

export function setUseLocalStore(value: boolean) {
  usingLocalStore = value;
}

export function isUsingLocalStore(): boolean {
  return usingLocalStore;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'portal-db.json');

function createInitialData(): LocalDatabase {
  const now = new Date().toISOString();
  const defaultPass = hashPassword('Password123!');

  return {
    nextIds: {
      users: 4,
      employees: 8,
      attendance: 5,
      leaves: 3,
      payroll: 4,
      recruitment: 3,
      candidates: 3,
      documents: 3,
    },
    users: [
      {
        id: 1,
        uid: 'local_seed_admin',
        email: 'admin@demo-portal.com',
        password: defaultPass,
        role: 'admin',
        name: 'Demo Administrator',
        createdAt: now,
      },
      {
        id: 2,
        uid: 'local_seed_hr',
        email: 'hr@demo-portal.com',
        password: defaultPass,
        role: 'hr',
        name: 'Demo HR Specialist',
        createdAt: now,
      },
      {
        id: 3,
        uid: 'local_seed_employee',
        email: 'employee@demo-portal.com',
        password: defaultPass,
        role: 'employee',
        name: 'Demo Employee',
        createdAt: now,
      },
    ],
    employees: [
      {
        id: 1,
        userId: 1,
        employeeId: 'EMP-0001',
        firstName: 'Demo',
        lastName: 'Administrator',
        email: 'admin@demo-portal.com',
        phone: '+1 555-0101',
        department: 'Operations',
        designation: 'VP of Operations',
        status: 'active',
        joiningDate: '2024-01-15',
        salary: 12000,
        emergencyContactName: 'Alex Morgan',
        emergencyContactPhone: '+1 555-0191',
        createdAt: now,
      },
      {
        id: 2,
        userId: 2,
        employeeId: 'EMP-0002',
        firstName: 'Demo',
        lastName: 'HR Specialist',
        email: 'hr@demo-portal.com',
        phone: '+1 555-0102',
        department: 'HR',
        designation: 'People Operations Lead',
        status: 'active',
        joiningDate: '2024-03-10',
        salary: 8500,
        emergencyContactName: 'Jordan Lee',
        emergencyContactPhone: '+1 555-0192',
        createdAt: now,
      },
      {
        id: 3,
        userId: 3,
        employeeId: 'EMP-0003',
        firstName: 'Demo',
        lastName: 'Employee',
        email: 'employee@demo-portal.com',
        phone: '+1 555-0103',
        department: 'Engineering',
        designation: 'Software Engineer',
        status: 'active',
        joiningDate: '2025-02-01',
        salary: 9200,
        emergencyContactName: 'Taylor Brooks',
        emergencyContactPhone: '+1 555-0193',
        createdAt: now,
      },
      {
        id: 4,
        userId: null,
        employeeId: 'EMP-0004',
        firstName: 'Sophia',
        lastName: 'Alvarez',
        email: 'sophia.alvarez@company.com',
        phone: '+1 555-0104',
        department: 'HR',
        designation: 'Talent Acquisition Partner',
        status: 'active',
        joiningDate: '2024-06-20',
        salary: 7800,
        emergencyContactName: 'Carlos Alvarez',
        emergencyContactPhone: '+1 555-0194',
        createdAt: now,
      },
      {
        id: 5,
        userId: null,
        employeeId: 'EMP-0005',
        firstName: 'Liam',
        lastName: 'Patel',
        email: 'liam.patel@company.com',
        phone: '+1 555-0105',
        department: 'Engineering',
        designation: 'Senior Backend Engineer',
        status: 'active',
        joiningDate: '2023-11-05',
        salary: 11000,
        emergencyContactName: 'Priya Patel',
        emergencyContactPhone: '+1 555-0195',
        createdAt: now,
      },
      {
        id: 6,
        userId: null,
        employeeId: 'EMP-0006',
        firstName: 'Jackson',
        lastName: 'Ono',
        email: 'jackson.ono@company.com',
        phone: '+1 555-0106',
        department: 'Sales',
        designation: 'Account Executive',
        status: 'active',
        joiningDate: '2024-09-12',
        salary: 7400,
        emergencyContactName: 'Kenji Ono',
        emergencyContactPhone: '+1 555-0196',
        createdAt: now,
      },
      {
        id: 7,
        userId: null,
        employeeId: 'EMP-0007',
        firstName: 'Isabella',
        lastName: 'Garcia',
        email: 'isabella.garcia@company.com',
        phone: '+1 555-0107',
        department: 'Marketing',
        designation: 'Product Marketing Manager',
        status: 'active',
        joiningDate: '2025-01-08',
        salary: 8100,
        emergencyContactName: 'Elena Garcia',
        emergencyContactPhone: '+1 555-0197',
        createdAt: now,
      },
    ],
    attendance: [
      { id: 1, employeeId: 1, date: '2026-06-12', clockIn: '08:52:00', clockOut: '17:15:00', status: 'present', overtime: 15, createdAt: now },
      { id: 2, employeeId: 2, date: '2026-06-12', clockIn: '08:58:00', clockOut: '17:00:00', status: 'present', overtime: 0, createdAt: now },
      { id: 3, employeeId: 3, date: '2026-06-12', clockIn: '09:02:00', clockOut: '17:30:00', status: 'present', overtime: 30, createdAt: now },
      { id: 4, employeeId: 5, date: '2026-06-12', clockIn: '09:14:00', clockOut: '17:45:00', status: 'late', overtime: 45, createdAt: now },
    ],
    leaves: [
      { id: 1, employeeId: 3, leaveType: 'Annual Leave', startDate: '2026-06-22', endDate: '2026-06-24', reason: 'Family travel', status: 'pending', approvedBy: null, createdAt: now },
      { id: 2, employeeId: 6, leaveType: 'Sick Leave', startDate: '2026-06-10', endDate: '2026-06-11', reason: 'Dental appointment and recovery', status: 'approved', approvedBy: 2, createdAt: now },
    ],
    payroll: [
      { id: 1, employeeId: 1, month: '2026-06', basicSalary: 12000, allowances: 600, deductions: 180, tax: 1200, netSalary: 11220, status: 'paid', createdAt: now },
      { id: 2, employeeId: 2, month: '2026-06', basicSalary: 8500, allowances: 425, deductions: 128, tax: 850, netSalary: 7947, status: 'paid', createdAt: now },
      { id: 3, employeeId: 3, month: '2026-06', basicSalary: 9200, allowances: 460, deductions: 138, tax: 920, netSalary: 8602, status: 'unpaid', createdAt: now },
    ],
    recruitment: [
      { id: 1, title: 'Senior Full-Stack Engineer', department: 'Engineering', description: 'Build and maintain TypeScript, React, Node.js, and PostgreSQL enterprise services.', status: 'open', createdAt: now },
      { id: 2, title: 'People Operations Specialist', department: 'HR', description: 'Coordinate onboarding, benefits administration, and employee relations.', status: 'open', createdAt: now },
    ],
    candidates: [
      { id: 1, jobId: 1, name: 'Maya Lin', email: 'maya.lin@example.com', resumeContent: '6 years of experience with React, Node.js, TypeScript, PostgreSQL, and cloud deployments.', aiScore: null, aiFeedback: null, status: 'applied', interviewDate: null, createdAt: now },
      { id: 2, jobId: 2, name: 'Noah Bennett', email: 'noah.bennett@example.com', resumeContent: '4 years in HR operations, payroll compliance, and ATS recruiting workflows.', aiScore: 84, aiFeedback: 'Strong alignment with HR operations and compliance requirements.', status: 'screening', interviewDate: null, createdAt: now },
    ],
    documents: [
      { id: 1, employeeId: 3, name: 'Employment_Agreement.pdf', type: 'Contract', content: 'Signed full-time employment agreement.', createdAt: now },
      { id: 2, employeeId: 2, name: 'HR_Compliance_Cert.pdf', type: 'Certificate', content: 'SHRM-CP certification record.', createdAt: now },
    ],
  };
}

let cachedDb: LocalDatabase | null = null;

export function getLocalDb(): LocalDatabase {
  if (cachedDb) return cachedDb;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      cachedDb = JSON.parse(raw) as LocalDatabase;
      return cachedDb;
    }
  } catch (err) {
    console.warn('Could not read local store file, initializing fresh store:', err);
  }
  cachedDb = createInitialData();
  saveLocalDb();
  return cachedDb;
}

export function saveLocalDb() {
  if (!cachedDb) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(cachedDb, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed saving local store:', err);
  }
}

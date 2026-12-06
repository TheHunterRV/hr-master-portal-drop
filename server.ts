import express from "express";
import path from "path";
import "dotenv/config";
import { GoogleGenAI, Type } from "@google/genai";
import { eq, and, desc, sql } from "drizzle-orm";

// Initialize DB and Schema with full extension imports for ES Module resolution
import { db } from "./src/db/index.ts";
import { 
  users, 
  employees, 
  attendance, 
  leaves, 
  payroll, 
  recruitment, 
  candidates, 
  documents 
} from "./src/db/schema.ts";
import { requireAuth, AuthRequest } from "./src/middleware/auth.ts";
import { getLocalDb, isUsingLocalStore, saveLocalDb, setUseLocalStore } from "./src/db/local-store.ts";

const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";

app.use(express.json());

// Initialize language model client with lazy API key lookup
const getModelClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("WARNING: GEMINI_API_KEY environment variable is not defined.");
  }
  return new GoogleGenAI({
    apiKey: apiKey || "MOCK_KEY",
  });
};

const getLocalDateStr = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

// ---------------------------------------------------------
//  API ROUTES SECTION
// ---------------------------------------------------------

import { hashPassword, verifyPassword, signToken } from "./src/lib/auth-helpers.ts";
import crypto from "crypto";

// Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// 0. AUTHENTICATION ENDPOINTS
app.post("/api/auth/signup", async (req, res) => {
  if (process.env.VERCEL) return res.sendStatus(403);
  try {
    const { email, password, name, role } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required credentials" });
    }

    const emailLower = email.trim().toLowerCase();

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const existing = store.users.find((u) => u.email.toLowerCase() === emailLower);
      if (existing) {
        if (!existing.password) {
          existing.password = hashPassword(password);
          existing.name = name || existing.name;
          saveLocalDb();
          const token = signToken({ uid: existing.uid, email: existing.email, name: existing.name || "" });
          return res.json({
            token,
            user: { uid: existing.uid, email: existing.email, name: existing.name, role: existing.role },
          });
        }
        return res.status(400).json({ error: "An account with this email is already registered." });
      }

      const localUid = `local_user_${crypto.randomBytes(8).toString("hex")}`;
      const newUser = {
        id: store.nextIds.users++,
        uid: localUid,
        email: emailLower,
        password: hashPassword(password),
        name: name || emailLower.split("@")[0],
        role: role || "employee",
        createdAt: new Date().toISOString(),
      };
      store.users.push(newUser);

      const matchedEmp = store.employees.find((e) => e.email.toLowerCase() === emailLower);
      if (matchedEmp) {
        matchedEmp.userId = newUser.id;
      }
      saveLocalDb();

      const token = signToken({ uid: newUser.uid, email: newUser.email, name: newUser.name || "" });
      return res.json({
        token,
        user: { uid: newUser.uid, email: newUser.email, name: newUser.name, role: newUser.role },
      });
    }
    
    // Check if user already exists
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, emailLower))
      .limit(1);

    if (existing.length > 0) {
      // If user exists but has no password (registered via Google), support adding password
      if (!existing[0].password) {
        const pwdHash = hashPassword(password);
        const [updatedUser] = await db
          .update(users)
          .set({ password: pwdHash, name: name || existing[0].name })
          .where(eq(users.uid, existing[0].uid))
          .returning();

        const token = signToken({ uid: updatedUser.uid, email: updatedUser.email, name: updatedUser.name || "" });
        return res.json({
          token,
          user: {
            uid: updatedUser.uid,
            email: updatedUser.email,
            name: updatedUser.name,
            role: updatedUser.role,
          }
        });
      }
      return res.status(400).json({ error: "An account with this email is already registered." });
    }

    const localUid = `local_user_${crypto.randomBytes(8).toString("hex")}`;
    const pwdHash = hashPassword(password);
    
    // Create local user in DB
    const [newUser] = await db
      .insert(users)
      .values({
        uid: localUid,
        email: emailLower,
        password: pwdHash,
        name: name || emailLower.split("@")[0],
        role: role || "employee",
      })
      .returning();

    // Check if there's a matching employee profile by email, and link it
    const matchedEmployee = await db
      .select()
      .from(employees)
      .where(eq(employees.email, emailLower))
      .limit(1);

    if (matchedEmployee.length > 0) {
      await db
        .update(employees)
        .set({ userId: newUser.id })
        .where(eq(employees.id, matchedEmployee[0].id));
    }

    const token = signToken({ uid: newUser.uid, email: newUser.email, name: newUser.name || "" });
    res.json({
      token,
      user: {
        uid: newUser.uid,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
      }
    });

  } catch (err: any) {
    console.error("Error signing up:", err);
    res.status(500).json({ error: "Sign up failure: " + err.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required credentials" });
    }

    const emailLower = email.trim().toLowerCase();

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const userRecord = store.users.find((u) => u.email.toLowerCase() === emailLower);
      if (!userRecord) {
        return res.status(401).json({ error: "No account matched these credentials." });
      }
      if (!userRecord.password) {
        return res.status(401).json({ error: "This email was registered using Google Sign-In. Please click the Google login button." });
      }
      if (!verifyPassword(password, userRecord.password)) {
        return res.status(401).json({ error: "Invalid email or password parameter." });
      }
      const token = signToken({ uid: userRecord.uid, email: userRecord.email, name: userRecord.name || "" });
      return res.json({
        token,
        user: { uid: userRecord.uid, email: userRecord.email, name: userRecord.name, role: userRecord.role },
      });
    }

    // Query user
    const found = await db
      .select()
      .from(users)
      .where(eq(users.email, emailLower))
      .limit(1);

    if (found.length === 0) {
      return res.status(401).json({ error: "No account matched these credentials." });
    }

    const userRecord = found[0];
    if (!userRecord.password) {
      return res.status(401).json({ error: "This email was registered using Google Sign-In. Please click the Google login button." });
    }

    const isMatch = verifyPassword(password, userRecord.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email or password parameter." });
    }

    const token = signToken({ uid: userRecord.uid, email: userRecord.email, name: userRecord.name || "" });
    res.json({
      token,
      user: {
        uid: userRecord.uid,
        email: userRecord.email,
        name: userRecord.name,
        role: userRecord.role,
      }
    });

  } catch (err: any) {
    console.error("Error logging in:", err);
    res.status(500).json({ error: "Login failure: " + err.message });
  }
});

// 1. GET /api/me - Retrieve current synced user and linked employee identity
app.get("/api/me", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.userSession!;

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const emp = store.employees.find((e) => e.email.toLowerCase() === user.email.toLowerCase()) || null;
      return res.json({
        uid: user.uid,
        email: user.email,
        role: user.role,
        name: user.name,
        employeeProfile: emp,
      });
    }
    
    // Find if this user email is linked to any employee record
    const empRecord = await db
      .select()
      .from(employees)
      .where(eq(employees.email, user.email))
      .limit(1);

    res.json({
      uid: user.uid,
      email: user.email,
      role: user.role,
      name: user.name,
      employeeProfile: empRecord.length > 0 ? empRecord[0] : null,
    });
  } catch (error: any) {
    console.error("Error in /api/me:", error);
    res.status(500).json({ error: "Failed to fetch user state: " + error.message });
  }
});

// Update role trigger (dev utility / fast user toggling)
app.put("/api/me/role", requireAuth, async (req: AuthRequest, res) => {
  if (process.env.VERCEL) return res.sendStatus(403);
  try {
    const { role } = req.body;
    if (!role || !['employee', 'hr', 'admin'].includes(role)) {
      return res.status(400).json({ error: "Invalid role value. Must be 'employee', 'hr', or 'admin'" });
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const u = store.users.find((item) => item.id === req.userSession!.id);
      if (u) {
        u.role = role;
        saveLocalDb();
      }
      return res.json({ success: true, role });
    }

    await db
      .update(users)
      .set({ role })
      .where(eq(users.id, req.userSession!.id));

    res.json({ success: true, role });
  } catch (error: any) {
    console.error("Error updating profile role:", error);
    res.status(500).json({ error: "Failed to update profile role: " + error.message });
  }
});

// 2. GET /api/dashboard - Metrics aggregator for administrators and supervisors
app.get("/api/dashboard", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const todayStr = getLocalDateStr();
      let presentToday = store.attendance.filter((a) => a.date === todayStr && a.status === "present").length;
      if (presentToday === 0) {
        presentToday = store.attendance.filter((a) => a.date === "2026-06-12" && a.status === "present").length;
      }

      const deptMap = new Map<string, number>();
      for (const emp of store.employees) {
        deptMap.set(emp.department, (deptMap.get(emp.department) || 0) + 1);
      }

      const recentLeaves = [...store.leaves]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6)
        .map((l) => {
          const emp = store.employees.find((e) => e.id === l.employeeId);
          return {
            id: l.id,
            leaveType: l.leaveType,
            startDate: l.startDate,
            endDate: l.endDate,
            status: l.status,
            firstName: emp?.firstName || "Employee",
            lastName: emp?.lastName || `#${l.employeeId}`,
            department: emp?.department || "General",
          };
        });

      return res.json({
        totalEmployees: store.employees.length,
        pendingLeaves: store.leaves.filter((l) => l.status === "pending").length,
        activeJobs: store.recruitment.filter((j) => j.status === "open").length,
        presentToday,
        departmentDistribution: Array.from(deptMap.entries()).map(([department, count]) => ({ department, count })),
        recentLeaves,
      });
    }
    const userRole = req.userSession?.role;
    const userEmail = req.userSession?.email;

    // Get basic metric counts
    const empCountResult = await db.select({ count: sql<number>`count(*)::int` }).from(employees);
    const activeLeaveCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(leaves)
      .where(eq(leaves.status, "pending"));
    const recruitCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(recruitment)
      .where(eq(recruitment.status, "open"));

    // Check today's attendance, falling back to seeded date if none recorded today
    const todayStr = getLocalDateStr();
    let attendanceCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(attendance)
      .where(and(eq(attendance.date, todayStr), eq(attendance.status, "present")));

    if (Number(attendanceCount[0]?.count || 0) === 0) {
      attendanceCount = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(attendance)
        .where(and(eq(attendance.date, "2026-06-12"), eq(attendance.status, "present")));
    }

    // Department Distribution
    const deptDistributionResult = await db
      .select({
        department: employees.department,
        count: sql<number>`count(*)::int`,
      })
      .from(employees)
      .groupBy(employees.department);

    // Recent activity metrics for dashboard list
    const recentLeaves = await db
      .select({
        id: leaves.id,
        leaveType: leaves.leaveType,
        startDate: leaves.startDate,
        endDate: leaves.endDate,
        status: leaves.status,
        firstName: employees.firstName,
        lastName: employees.lastName,
        department: employees.department,
      })
      .from(leaves)
      .innerJoin(employees, eq(leaves.employeeId, employees.id))
      .orderBy(desc(leaves.createdAt))
      .limit(6);

    res.json({
      totalEmployees: empCountResult[0]?.count || 0,
      pendingLeaves: activeLeaveCount[0]?.count || 0,
      activeJobs: recruitCount[0]?.count || 0,
      presentToday: attendanceCount[0]?.count || 0,
      departmentDistribution: deptDistributionResult,
      recentLeaves,
    });
  } catch (error: any) {
    console.error("Error in /api/dashboard:", error);
    res.status(500).json({ error: "Failed to fetch dashboard metrics" });
  }
});

// 3. Employees Management API Endpoints
app.get("/api/employees", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const list = [...store.employees].sort((a, b) => a.employeeId.localeCompare(b.employeeId));
      return res.json(list);
    }
    const list = await db.select().from(employees).orderBy(employees.employeeId);
    res.json(list);
  } catch (error: any) {
    console.error("Error fetching employees:", error);
    res.status(500).json({ error: "Failed to fetch employees list" });
  }
});

app.post("/api/employees", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { 
      firstName, 
      lastName, 
      email, 
      phone, 
      department, 
      designation, 
      joiningDate, 
      salary, 
      emergencyContactName, 
      emergencyContactPhone 
    } = req.body;

    if (!firstName || !lastName || !email || !department || !designation || !joiningDate) {
      return res.status(400).json({ error: "Required fields missing" });
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      let nextNum = store.employees.length + 1;
      let generatedEmployeeId = `EMP-${String(nextNum).padStart(4, "0")}`;
      while (store.employees.some((e) => e.employeeId === generatedEmployeeId)) {
        nextNum++;
        generatedEmployeeId = `EMP-${String(nextNum).padStart(4, "0")}`;
      }
      const normalizedEmail = email.trim().toLowerCase();
      const matchedUser = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      const newEmp = {
        id: store.nextIds.employees++,
        userId: matchedUser ? matchedUser.id : null,
        employeeId: generatedEmployeeId,
        firstName,
        lastName,
        email: normalizedEmail,
        phone: phone || null,
        department,
        designation,
        status: "active",
        joiningDate,
        salary: Number(salary) || 0,
        emergencyContactName: emergencyContactName || null,
        emergencyContactPhone: emergencyContactPhone || null,
        createdAt: new Date().toISOString(),
      };
      store.employees.push(newEmp);
      saveLocalDb();
      return res.status(201).json(newEmp);
    }

    // Determine next unique Employee ID
    const empCount = await db.select({ count: sql<number>`count(*)::int` }).from(employees);
    let nextNum = Number(empCount[0]?.count || 0) + 1;
    let generatedEmployeeId = `EMP-${String(nextNum).padStart(4, "0")}`;
    while (true) {
      const existingId = await db
        .select({ id: employees.id })
        .from(employees)
        .where(eq(employees.employeeId, generatedEmployeeId))
        .limit(1);
      if (existingId.length === 0) break;
      nextNum++;
      generatedEmployeeId = `EMP-${String(nextNum).padStart(4, "0")}`;
    }

    const normalizedEmail = email.trim().toLowerCase();

    const [newEmp] = await db.insert(employees)
      .values({
        employeeId: generatedEmployeeId,
        firstName,
        lastName,
        email: normalizedEmail,
        phone,
        department,
        designation,
        joiningDate,
        salary: Number(salary) || 0,
        emergencyContactName,
        emergencyContactPhone,
        status: "active",
      })
      .returning();

    // Link matched user if they exist in users table
    const matchedUser = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
    if (matchedUser.length > 0) {
      await db.update(employees)
        .set({ userId: matchedUser[0].id })
        .where(eq(employees.id, newEmp.id));
    }

    res.status(201).json(newEmp);
  } catch (error: any) {
    console.error("Error creating employee:", error);
    res.status(500).json({ error: "Failed to expand workforce directory" });
  }
});

app.get("/api/employees/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const empId = Number(req.params.id);
    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const emp = store.employees.find((e) => e.id === empId);
      if (!emp) {
        return res.status(404).json({ error: "Employee record not found" });
      }
      return res.json({
        details: emp,
        attendance: store.attendance.filter((a) => a.employeeId === empId).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10),
        leaves: store.leaves.filter((l) => l.employeeId === empId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        payroll: store.payroll.filter((p) => p.employeeId === empId).sort((a, b) => b.month.localeCompare(a.month)),
        documents: store.documents.filter((d) => d.employeeId === empId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      });
    }
    const empRecord = await db.select().from(employees).where(eq(employees.id, empId)).limit(1);
    if (empRecord.length === 0) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    // Fetch related records
    const attendanceLogs = await db
      .select()
      .from(attendance)
      .where(eq(attendance.employeeId, empId))
      .orderBy(desc(attendance.date))
      .limit(10);

    const leaveLogs = await db
      .select()
      .from(leaves)
      .where(eq(leaves.employeeId, empId))
      .orderBy(desc(leaves.createdAt));

    const payrollLogs = await db
      .select()
      .from(payroll)
      .where(eq(payroll.employeeId, empId))
      .orderBy(desc(payroll.month));

    const fileDocs = await db
      .select()
      .from(documents)
      .where(eq(documents.employeeId, empId))
      .orderBy(desc(documents.createdAt));

    res.json({
      details: empRecord[0],
      attendance: attendanceLogs,
      leaves: leaveLogs,
      payroll: payrollLogs,
      documents: fileDocs,
    });
  } catch (error: any) {
    console.error("Error fetching single employee:", error);
    res.status(500).json({ error: "Error retrieving personnel profile file" });
  }
});

app.put("/api/employees/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const empId = Number(req.params.id);
    if (Number.isNaN(empId)) {
      return res.status(400).json({ error: "Invalid employee ID" });
    }
    const { 
      firstName, 
      lastName, 
      phone, 
      department, 
      designation, 
      joiningDate, 
      salary, 
      emergencyContactName, 
      emergencyContactPhone,
      status 
    } = req.body;

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const emp = store.employees.find((e) => e.id === empId);
      if (!emp) {
        return res.status(404).json({ error: "Employee record not found" });
      }
      Object.assign(emp, {
        firstName: firstName ?? emp.firstName,
        lastName: lastName ?? emp.lastName,
        phone: phone ?? emp.phone,
        department: department ?? emp.department,
        designation: designation ?? emp.designation,
        joiningDate: joiningDate ?? emp.joiningDate,
        salary: salary !== undefined ? Number(salary) || 0 : emp.salary,
        emergencyContactName: emergencyContactName ?? emp.emergencyContactName,
        emergencyContactPhone: emergencyContactPhone ?? emp.emergencyContactPhone,
        status: status ?? emp.status,
      });
      saveLocalDb();
      return res.json(emp);
    }

    const [updated] = await db
      .update(employees)
      .set({
        firstName,
        lastName,
        phone,
        department,
        designation,
        joiningDate,
        salary: Number(salary) || 0,
        emergencyContactName,
        emergencyContactPhone,
        status,
      })
      .where(eq(employees.id, empId))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    res.json(updated);
  } catch (error: any) {
    console.error("Error updating employee:", error);
    res.status(500).json({ error: "Could not apply profile modifications" });
  }
});

app.delete("/api/employees/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const empId = Number(req.params.id);
    if (Number.isNaN(empId)) {
      return res.status(400).json({ error: "Invalid employee ID" });
    }
    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const emp = store.employees.find((e) => e.id === empId);
      if (!emp) {
        return res.status(404).json({ error: "Employee record not found" });
      }
      emp.status = "offboarded";
      saveLocalDb();
      return res.json({ message: "Employee marked as offboarded successfully", record: emp });
    }
    // Secure soft-delete style offboarding
    const [offboarded] = await db
      .update(employees)
      .set({ status: "offboarded" })
      .where(eq(employees.id, empId))
      .returning();

    if (!offboarded) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    res.json({ message: "Employee marked as offboarded successfully", record: offboarded });
  } catch (error: any) {
    console.error("Error deleting employee:", error);
    res.status(500).json({ error: "Failed to offboard employee" });
  }
});

// 4. Attendance Clock Tracker
app.get("/api/attendance/status", requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = req.userSession!.email;
    const today = getLocalDateStr(); // YYYY-MM-DD

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const emp = store.employees.find((e) => e.email.toLowerCase() === email.toLowerCase());
      if (!emp) {
        return res.json({ isEmployee: false });
      }
      const todayLog = store.attendance.find((a) => a.employeeId === emp.id && a.date === today) || null;
      return res.json({
        isEmployee: true,
        employee: emp,
        todayLogs: todayLog,
        todayDate: today,
      });
    }
    
    // Find employee
    const emp = await db.select().from(employees).where(eq(employees.email, email)).limit(1);
    if (emp.length === 0) {
      return res.json({ isEmployee: false });
    }

    const logs = await db
      .select()
      .from(attendance)
      .where(and(eq(attendance.employeeId, emp[0].id), eq(attendance.date, today)))
      .limit(1);

    res.json({
      isEmployee: true,
      employee: emp[0],
      todayLogs: logs.length > 0 ? logs[0] : null,
      todayDate: today,
    });
  } catch (error: any) {
    console.error("Error fetching attendance status:", error);
    res.status(500).json({ error: "Failed to fetch attendance summary" });
  }
});

app.post("/api/attendance/clock-in", requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = req.userSession!.email;
    const today = getLocalDateStr();
    const timeNow = new Date().toTimeString().split(" ")[0]; // HH:MM:SS

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const emp = store.employees.find((e) => e.email.toLowerCase() === email.toLowerCase());
      if (!emp) {
        return res.status(404).json({ error: "Employee record not linked to this profile" });
      }
      if (store.attendance.some((a) => a.employeeId === emp.id && a.date === today)) {
        return res.status(400).json({ error: "Already clocked-in today" });
      }
      const log = {
        id: store.nextIds.attendance++,
        employeeId: emp.id,
        date: today,
        clockIn: timeNow,
        clockOut: null,
        status: timeNow > "09:05:00" ? "late" : "present",
        overtime: 0,
        createdAt: new Date().toISOString(),
      };
      store.attendance.push(log);
      saveLocalDb();
      return res.status(201).json(log);
    }

    const emp = await db.select().from(employees).where(eq(employees.email, email)).limit(1);
    if (emp.length === 0) {
      return res.status(404).json({ error: "Employee record not linked to this Google profile" });
    }

    // Check if clocked in already today
    const existing = await db
      .select()
      .from(attendance)
      .where(and(eq(attendance.employeeId, emp[0].id), eq(attendance.date, today)))
      .limit(1);

    if (existing.length > 0) {
      return res.status(400).json({ error: "Already clocked-in today" });
    }

    // Determine lateness (8:01 AM or similar. Standard threshold 09:05:00)
    // Seed and use reasonable rules
    const limitHour = "09:05:00";
    const status = timeNow > limitHour ? "late" : "present";

    const [log] = await db.insert(attendance)
      .values({
        employeeId: emp[0].id,
        date: today,
        clockIn: timeNow,
        status,
        overtime: 0,
      })
      .returning();

    res.status(201).json(log);
  } catch (error: any) {
    console.error("Error in clock-in:", error);
    res.status(500).json({ error: "Failed to record clock-in stamp" });
  }
});

app.post("/api/attendance/clock-out", requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = req.userSession!.email;
    const today = getLocalDateStr();
    const timeNow = new Date().toTimeString().split(" ")[0];

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const emp = store.employees.find((e) => e.email.toLowerCase() === email.toLowerCase());
      if (!emp) {
        return res.status(404).json({ error: "Employee record not linked" });
      }
      const existing = store.attendance.find((a) => a.employeeId === emp.id && a.date === today);
      if (!existing) {
        return res.status(400).json({ error: "No clock-in record found for today" });
      }
      let overtimeMins = 0;
      if (timeNow > "17:00:00") {
        const [clockHours, clockMins] = timeNow.split(":").map(Number);
        const diffMins = (clockHours * 60 + clockMins) - (17 * 60);
        overtimeMins = diffMins > 0 ? diffMins : 0;
      }
      existing.clockOut = timeNow;
      existing.overtime = overtimeMins;
      saveLocalDb();
      return res.json(existing);
    }

    const emp = await db.select().from(employees).where(eq(employees.email, email)).limit(1);
    if (emp.length === 0) {
      return res.status(404).json({ error: "Employee record not linked" });
    }

    const existing = await db
      .select()
      .from(attendance)
      .where(and(eq(attendance.employeeId, emp[0].id), eq(attendance.date, today)))
      .limit(1);

    if (existing.length === 0) {
      return res.status(400).json({ error: "No clock-in record found for today" });
    }

    // Calculate overtime (standard working hours: 9AM to 5PM = 8 hours)
    // Let's assume standard leave work is 17:00:00 (5 PM). 
    // Calculating difference in minutes for simple mock estimation
    let overtimeMins = 0;
    if (timeNow > "17:00:00") {
      const clockHours = Number(timeNow.split(":")[0]);
      const clockMins = Number(timeNow.split(":")[1]);
      const diffMins = (clockHours * 60 + clockMins) - (17 * 60);
      overtimeMins = diffMins > 0 ? diffMins : 0;
    }

    const [updated] = await db
      .update(attendance)
      .set({
        clockOut: timeNow,
        overtime: overtimeMins,
      })
      .where(eq(attendance.id, existing[0].id))
      .returning();

    res.json(updated);
  } catch (error: any) {
    console.error("Clock out failure:", error);
    res.status(500).json({ error: "Failed to register clock-out index" });
  }
});

// Bulk Import Attendance Registers (e.g. from Excel spreadsheets)
app.post("/api/attendance/bulk-import", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { logs } = req.body;
    if (!logs || !Array.isArray(logs)) {
      return res.status(400).json({ error: "Invalid payload: format must be { logs: [...] }" });
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const empMap = new Map<string, number>();
      store.employees.forEach((e) => empMap.set(e.employeeId.trim().toLowerCase(), e.id));
      const results = [];
      const errors = [];
      for (let i = 0; i < logs.length; i++) {
        const log = logs[i];
        const empIdStr = String(log.employeeId || "").trim().toLowerCase();
        if (!empIdStr) {
          errors.push(`Row ${i + 1}: Missing Employee ID value`);
          continue;
        }
        const dbEmpId = empMap.get(empIdStr);
        if (!dbEmpId) {
          errors.push(`Row ${i + 1}: Employee code "${log.employeeId}" not registered in portal`);
          continue;
        }
        const dateStr = String(log.date || "").trim();
        if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
          errors.push(`Row ${i + 1}: Date "${log.date || 'Empty'}" must be YYYY-MM-DD compliant`);
          continue;
        }
        const existing = store.attendance.find((a) => a.employeeId === dbEmpId && a.date === dateStr);
        const logValues = {
          employeeId: dbEmpId,
          date: dateStr,
          clockIn: log.clockIn || null,
          clockOut: log.clockOut || null,
          status: log.status || "present",
          overtime: Number(log.overtime) || 0,
        };
        if (existing) {
          Object.assign(existing, logValues);
        } else {
          store.attendance.push({ id: store.nextIds.attendance++, ...logValues, createdAt: new Date().toISOString() });
        }
        results.push(log);
      }
      saveLocalDb();
      return res.json({ success: true, importedCount: results.length, errors });
    }

    const results = [];
    const errors = [];

    // Prefetch employees schema definitions for resolving code mappings
    const allEmployeesList = await db.select().from(employees);
    const empMap = new Map();
    allEmployeesList.forEach(e => {
      empMap.set(e.employeeId.trim().toLowerCase(), e.id);
    });

    for (let i = 0; i < logs.length; i++) {
      const log = logs[i];
      const empIdStr = String(log.employeeId || "").trim().toLowerCase();
      
      if (!empIdStr) {
        errors.push(`Row ${i + 1}: Missing Employee ID value`);
        continue;
      }

      const dbEmpId = empMap.get(empIdStr);
      if (!dbEmpId) {
        errors.push(`Row ${i + 1}: Employee code "${log.employeeId}" not registered in portal`);
        continue;
      }

      const dateStr = String(log.date || "").trim();
      if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        errors.push(`Row ${i + 1}: Date "${log.date || 'Empty'}" must be YYYY-MM-DD compliant`);
        continue;
      }

      // Check if record exists already for this employee identity on this day
      const existing = await db
        .select()
        .from(attendance)
        .where(and(eq(attendance.employeeId, dbEmpId), eq(attendance.date, dateStr)))
        .limit(1);

      const logValues = {
        employeeId: dbEmpId,
        date: dateStr,
        clockIn: log.clockIn || null,
        clockOut: log.clockOut || null,
        status: log.status || "present",
        overtime: Number(log.overtime) || 0,
      };

      if (existing.length > 0) {
        await db
          .update(attendance)
          .set(logValues)
          .where(eq(attendance.id, existing[0].id));
      } else {
        await db.insert(attendance).values(logValues);
      }
      results.push(log);
    }

    res.json({
      success: true,
      importedCount: results.length,
      errors,
    });
  } catch (error: any) {
    console.error("Bulk attendance import trace error:", error);
    res.status(500).json({ error: "Failed to persist excel logs: " + error.message });
  }
});

// 5. Leave Approvals Workflow
app.get("/api/leaves", requireAuth, async (req: AuthRequest, res) => {
  try {
    const role = req.userSession!.role;
    const email = req.userSession!.email;

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      if (role === 'admin' || role === 'hr') {
        const allRequests = [...store.leaves]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((l) => {
            const emp = store.employees.find((e) => e.id === l.employeeId);
            return {
              id: l.id,
              leaveType: l.leaveType,
              startDate: l.startDate,
              endDate: l.endDate,
              reason: l.reason,
              status: l.status,
              createdAt: l.createdAt,
              employeeId: emp?.id ?? l.employeeId,
              firstName: emp?.firstName ?? "Employee",
              lastName: emp?.lastName ?? `#${l.employeeId}`,
              department: emp?.department ?? "General",
              designation: emp?.designation ?? "",
            };
          });
        return res.json(allRequests);
      }
      const emp = store.employees.find((e) => e.email.toLowerCase() === email.toLowerCase());
      if (!emp) return res.json([]);
      return res.json(store.leaves.filter((l) => l.employeeId === emp.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }

    if (role === 'admin' || role === 'hr') {
      // Supervisor gets all leave requests
      const allRequests = await db
        .select({
          id: leaves.id,
          leaveType: leaves.leaveType,
          startDate: leaves.startDate,
          endDate: leaves.endDate,
          reason: leaves.reason,
          status: leaves.status,
          createdAt: leaves.createdAt,
          employeeId: employees.id,
          firstName: employees.firstName,
          lastName: employees.lastName,
          department: employees.department,
          designation: employees.designation,
        })
        .from(leaves)
        .innerJoin(employees, eq(leaves.employeeId, employees.id))
        .orderBy(desc(leaves.createdAt));
      return res.json(allRequests);
    } else {
      // Self-service gets only self leave tracker
      const emp = await db.select().from(employees).where(eq(employees.email, email)).limit(1);
      if (emp.length === 0) {
        return res.json([]);
      }
      const selfList = await db
        .select()
        .from(leaves)
        .where(eq(leaves.employeeId, emp[0].id))
        .orderBy(desc(leaves.createdAt));
      return res.json(selfList);
    }
  } catch (error: any) {
    console.error("Error listing leaves:", error);
    res.status(500).json({ error: "Failed to listing leave applications" });
  }
});

app.post("/api/leaves", requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = req.userSession!.email;
    const { leaveType, startDate, endDate, reason } = req.body;

    if (!leaveType || !startDate || !endDate || !reason) {
      return res.status(400).json({ error: "Required fields missing" });
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const emp = store.employees.find((e) => e.email.toLowerCase() === email.toLowerCase());
      if (!emp) {
        return res.status(404).json({ error: "Employee record unlinked from this login profile" });
      }
      const newLeave = {
        id: store.nextIds.leaves++,
        employeeId: emp.id,
        leaveType,
        startDate,
        endDate,
        reason,
        status: "pending",
        approvedBy: null,
        createdAt: new Date().toISOString(),
      };
      store.leaves.push(newLeave);
      saveLocalDb();
      return res.status(201).json(newLeave);
    }

    const emp = await db.select().from(employees).where(eq(employees.email, email)).limit(1);
    if (emp.length === 0) {
      return res.status(404).json({ error: "Employee record unlinked from this login profile" });
    }

    const [newLeave] = await db.insert(leaves)
      .values({
        employeeId: emp[0].id,
        leaveType,
        startDate,
        endDate,
        reason,
        status: "pending",
      })
      .returning();

    res.status(201).json(newLeave);
  } catch (error: any) {
    console.error("Apply leave failure:", error);
    res.status(500).json({ error: "Cannot submit leave requisition" });
  }
});

app.put("/api/leaves/:id/approve", requireAuth, async (req: AuthRequest, res) => {
  try {
    const leaveId = Number(req.params.id);
    const { status } = req.body; // 'approved' or 'rejected'
    const adminUserId = req.userSession!.id;

    if (Number.isNaN(leaveId) || !['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: "Invalid leave ID or status" });
    }

    if (req.userSession!.role !== 'admin' && req.userSession!.role !== 'hr') {
      return res.status(403).json({ error: "Forbidden: Only Admin/HR can handle decision actions" });
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const leave = store.leaves.find((l) => l.id === leaveId);
      if (!leave) {
        return res.status(404).json({ error: "Leave request not found" });
      }
      leave.status = status;
      leave.approvedBy = adminUserId;
      saveLocalDb();
      return res.json(leave);
    }

    const [updated] = await db
      .update(leaves)
      .set({
        status,
        approvedBy: adminUserId,
      })
      .where(eq(leaves.id, leaveId))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: "Leave request not found" });
    }

    res.json(updated);
  } catch (error: any) {
    console.error("Leave work action failure:", error);
    res.status(500).json({ error: "Could not apply workflow change" });
  }
});

// 6. Payroll Manager
app.get("/api/payroll", requireAuth, async (req: AuthRequest, res) => {
  try {
    const role = req.userSession!.role;
    const email = req.userSession!.email;

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      if (role === 'admin' || role === 'hr') {
        const allPayroll = [...store.payroll]
          .sort((a, b) => b.month.localeCompare(a.month))
          .map((p) => {
            const emp = store.employees.find((e) => e.id === p.employeeId);
            return {
              id: p.id,
              month: p.month,
              basicSalary: p.basicSalary,
              allowances: p.allowances,
              deductions: p.deductions,
              tax: p.tax,
              netSalary: p.netSalary,
              status: p.status,
              createdAt: p.createdAt,
              employeeId: emp?.id ?? p.employeeId,
              firstName: emp?.firstName ?? "Employee",
              lastName: emp?.lastName ?? `#${p.employeeId}`,
              employee_id: emp?.employeeId ?? `EMP-${p.employeeId}`,
              department: emp?.department ?? "General",
            };
          });
        return res.json(allPayroll);
      }
      const emp = store.employees.find((e) => e.email.toLowerCase() === email.toLowerCase());
      if (!emp) return res.json([]);
      return res.json(store.payroll.filter((p) => p.employeeId === emp.id).sort((a, b) => b.month.localeCompare(a.month)));
    }

    if (role === 'admin' || role === 'hr') {
      const allPayroll = await db
        .select({
          id: payroll.id,
          month: payroll.month,
          basicSalary: payroll.basicSalary,
          allowances: payroll.allowances,
          deductions: payroll.deductions,
          tax: payroll.tax,
          netSalary: payroll.netSalary,
          status: payroll.status,
          createdAt: payroll.createdAt,
          employeeId: employees.id,
          firstName: employees.firstName,
          lastName: employees.lastName,
          employee_id: employees.employeeId,
          department: employees.department,
        })
        .from(payroll)
        .innerJoin(employees, eq(payroll.employeeId, employees.id))
        .orderBy(desc(payroll.month));
      res.json(allPayroll);
    } else {
      const emp = await db.select().from(employees).where(eq(employees.email, email)).limit(1);
      if (emp.length === 0) {
        return res.json([]);
      }
      const selfPayroll = await db
        .select()
        .from(payroll)
        .where(eq(payroll.employeeId, emp[0].id))
        .orderBy(desc(payroll.month));
      res.json(selfPayroll);
    }
  } catch (error: any) {
    console.error("Error retrieving billing payroll lists:", error);
    res.status(500).json({ error: "Failed to fetch payroll history lists" });
  }
});

app.post("/api/payroll/process", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { month } = req.body; // e.g. '2026-06'
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ error: "Valid month (YYYY-MM) is required" });
    }

    if (req.userSession!.role !== 'admin' && req.userSession!.role !== 'hr') {
      return res.status(403).json({ error: "Forbidden" });
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const staff = store.employees.filter((e) => e.status === "active");
      let processedCount = 0;
      for (const member of staff) {
        const duplicate = store.payroll.some((p) => p.employeeId === member.id && p.month === month);
        if (!duplicate) {
          const basic = member.salary;
          const allowances = Math.round(basic * 0.05);
          const deductions = Math.round(basic * 0.015);
          const tax = Math.round(basic * 0.10);
          const netSalary = basic + allowances - deductions - tax;
          store.payroll.push({
            id: store.nextIds.payroll++,
            employeeId: member.id,
            month,
            basicSalary: basic,
            allowances,
            deductions,
            tax,
            netSalary,
            status: "unpaid",
            createdAt: new Date().toISOString(),
          });
          processedCount++;
        }
      }
      saveLocalDb();
      return res.json({ message: "Payroll sweep finished successfully", processed: processedCount });
    }

    // Only process for active employees
    const staff = await db.select().from(employees).where(eq(employees.status, "active"));
    
    let processedCount = 0;
    for (const member of staff) {
      // Check if already processed for this specific employee for the specified month
      const duplicate = await db
        .select()
        .from(payroll)
        .where(and(eq(payroll.employeeId, member.id), eq(payroll.month, month)))
        .limit(1);

      if (duplicate.length === 0) {
        // Calculate basic structures
        const basic = member.salary;
        // Mock calculations: allowance 5% of base, deduction 2% of base, tax 10% of base
        const allowance = Math.round(basic * 0.05);
        const deduction = Math.round(basic * 0.015);
        const tax = Math.round(basic * 0.10);
        const netSal = basic + allowance - deduction - tax;

        await db.insert(payroll).values({
          employeeId: member.id,
          month,
          basicSalary: basic,
          allowances: allowance,
          deductions: deduction,
          tax,
          netSalary: netSal,
          status: "unpaid",
        });
        processedCount++;
      }
    }

    res.json({ message: "Payroll sweep finished successfully", processed: processedCount });
  } catch (error: any) {
    console.error("Error processing payslip batches:", error);
    res.status(500).json({ error: "Failed to batch process organizational payroll" });
  }
});

app.put("/api/payroll/:id/pay", requireAuth, async (req: AuthRequest, res) => {
  try {
    const pyId = Number(req.params.id);
    if (Number.isNaN(pyId)) {
      return res.status(400).json({ error: "Invalid payroll ID" });
    }
    if (req.userSession!.role !== 'admin' && req.userSession!.role !== 'hr') {
      return res.status(403).json({ error: "Forbidden: Operations are restricted to Admin/HR" });
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const record = store.payroll.find((p) => p.id === pyId);
      if (!record) {
        return res.status(404).json({ error: "Payroll record not found" });
      }
      record.status = "paid";
      saveLocalDb();
      return res.json(record);
    }

    const [paidRecord] = await db
      .update(payroll)
      .set({ status: "paid" })
      .where(eq(payroll.id, pyId))
      .returning();

    if (!paidRecord) {
      return res.status(404).json({ error: "Payroll record not found" });
    }

    res.json(paidRecord);
  } catch (error: any) {
    console.error("Payroll settlement failure:", error);
    res.status(500).json({ error: "Could not apply pay settlement action" });
  }
});

// 7. Job Board & Recruiting
app.get("/api/recruitment", async (req, res) => {
  try {
    if (isUsingLocalStore()) {
      const store = getLocalDb();
      return res.json([...store.recruitment].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }
    const listings = await db.select().from(recruitment).orderBy(desc(recruitment.createdAt));
    res.json(listings);
  } catch (error: any) {
    console.error("Error in recruitment query:", error);
    res.status(500).json({ error: "Failed to load Job Board openings" });
  }
});

app.post("/api/recruitment", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { title, department, description } = req.body;
    if (!title || !department || !description) {
      return res.status(400).json({ error: "Missing job specs" });
    }

    if (req.userSession!.role !== 'admin' && req.userSession!.role !== 'hr') {
      return res.status(403).json({ error: "Forbidden: Administrative access only" });
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const job = {
        id: store.nextIds.recruitment++,
        title,
        department,
        description,
        status: "open",
        createdAt: new Date().toISOString(),
      };
      store.recruitment.push(job);
      saveLocalDb();
      return res.status(201).json(job);
    }

    const [job] = await db.insert(recruitment)
      .values({
        title,
        department,
        description,
        status: "open",
      })
      .returning();

    res.status(201).json(job);
  } catch (error: any) {
    console.error("Job post error:", error);
    res.status(500).json({ error: "Failed to declare job requisition" });
  }
});

// Candidates lists for job
app.get("/api/recruitment/:jobId/candidates", requireAuth, async (req: AuthRequest, res) => {
  try {
    const jId = Number(req.params.jobId);
    if (isUsingLocalStore()) {
      const store = getLocalDb();
      return res.json(store.candidates.filter((c) => c.jobId === jId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }
    const applicants = await db
      .select()
      .from(candidates)
      .where(eq(candidates.jobId, jId))
      .orderBy(desc(candidates.createdAt));
    res.json(applicants);
  } catch (error: any) {
    console.error("Error fetching candidates:", error);
    res.status(500).json({ error: "Failed to load registered candidate profiles" });
  }
});

// Submit application to job
app.post("/api/recruitment/:jobId/candidates", async (req, res) => {
  try {
    const jobId = Number(req.params.jobId);
    const { name, email, resumeContent } = req.body;

    if (!name || !email || !resumeContent) {
      return res.status(400).json({ error: "Name, email and resume contents are required" });
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const candidate = {
        id: store.nextIds.candidates++,
        jobId,
        name,
        email,
        resumeContent,
        aiScore: null,
        aiFeedback: null,
        status: "applied",
        interviewDate: null,
        createdAt: new Date().toISOString(),
      };
      store.candidates.push(candidate);
      saveLocalDb();
      return res.status(201).json(candidate);
    }

    const [candidate] = await db.insert(candidates)
      .values({
        jobId,
        name,
        email,
        resumeContent,
        status: "applied",
      })
      .returning();

    res.status(201).json(candidate);
  } catch (error: any) {
    console.error("Apply job error:", error);
    res.status(500).json({ error: "Failed to file candidate application" });
  }
});

// Transition Candidate status or schedule interview
app.put("/api/candidates/:candidateId/status", requireAuth, async (req: AuthRequest, res) => {
  try {
    const candId = Number(req.params.candidateId);
    const { status, interviewDate } = req.body;
    if (Number.isNaN(candId) || !status) {
      return res.status(400).json({ error: "Invalid candidate ID or status" });
    }

    const updateObj: any = { status };
    if (interviewDate) {
      updateObj.interviewDate = interviewDate;
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const cand = store.candidates.find((c) => c.id === candId);
      if (!cand) {
        return res.status(404).json({ error: "Candidate record not found" });
      }
      cand.status = status;
      if (interviewDate) cand.interviewDate = interviewDate;
      saveLocalDb();
      return res.json(cand);
    }

    const [updated] = await db
      .update(candidates)
      .set(updateObj)
      .where(eq(candidates.id, candId))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: "Candidate record not found" });
    }

    res.json(updated);
  } catch (error: any) {
    console.error("Candidate status correction failed:", error);
    res.status(500).json({ error: "Could not apply candidate review change" });
  }
});

// 8. Automated resume screening & candidate evaluation
app.post("/api/candidates/:id/evaluate", requireAuth, async (req: AuthRequest, res) => {
  try {
    const candId = Number(req.params.id);
    if (Number.isNaN(candId)) {
      return res.status(400).json({ error: "Invalid candidate ID" });
    }

    let cand: any;
    let job: any;

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      cand = store.candidates.find((c) => c.id === candId);
      if (!cand) {
        return res.status(404).json({ error: "Candidate record not found" });
      }
      job = store.recruitment.find((j) => j.id === cand.jobId);
      if (!job) {
        return res.status(404).json({ error: "Assigned recruitment role specification missing" });
      }
    } else {
      // Fetch candidate and job postings
      const candResult = await db.select().from(candidates).where(eq(candidates.id, candId)).limit(1);
      if (candResult.length === 0) {
        return res.status(404).json({ error: "Candidate record not found" });
      }
      cand = candResult[0];

      const jobResult = await db.select().from(recruitment).where(eq(recruitment.id, cand.jobId)).limit(1);
      if (jobResult.length === 0) {
        return res.status(404).json({ error: "Assigned recruitment role specification missing" });
      }
      job = jobResult[0];
    }

    let parsedResult = { ai_score: 50, ai_feedback: "Parsed feedback could not be read." };

    if (!process.env.GEMINI_API_KEY) {
      const jobWords = `${job.title} ${job.department} ${job.description}`
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 3);
      const resumeLower = (cand.resumeContent || "").toLowerCase();
      const matched = Array.from(new Set(jobWords.filter((w) => resumeLower.includes(w))));
      const ratio = jobWords.length > 0 ? matched.length / Math.min(jobWords.length, 10) : 0.5;
      const score = Math.min(96, Math.max(45, Math.round(50 + ratio * 45)));
      parsedResult = {
        ai_score: score,
        ai_feedback: matched.length > 0
          ? `Candidate profile aligns with ${job.title} (${job.department}) on key terms: ${matched.slice(0, 6).join(", ")}. Recommended for further review.`
          : `Candidate submitted a profile for ${job.title}. Consider scheduling an initial screening call to verify role-specific experience.`,
      };
    } else {
      const client = getModelClient();

      const evaluationPrompt = `
        You are an expert HR Recruiter. Evaluate the candidate suitability score based on their resume match against the job posting details.
        
        JOB SPECS:
        Role Title: ${job.title}
        Department: ${job.department}
        Description and Requirements: ${job.description}
        
        CANDIDATE INFORMATION:
        Name: ${cand.name}
        Email: ${cand.email}
        Resume / Candidate Profile Text: 
        "${cand.resumeContent || 'No resume content provided.'}"
        
        Provide your review output in JSON format complying strictly with this schema:
        {
          "ai_score": (number/integer between 0 and 100 on how fitting they are),
          "ai_feedback": "Short feedback paragraph explaining strengths, weaknesses and suitability recommendation in professional tones"
        }
      `;

      const modelResponse = await client.models.generateContent({
        model: "gemini-2.5-flash",
        contents: evaluationPrompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ai_score: {
                type: Type.INTEGER,
                description: "The suitability score on a scale from 0 to 100.",
              },
              ai_feedback: {
                type: Type.STRING,
                description: "A summary feedback of the candidate profile matches and gaps.",
              },
            },
            required: ["ai_score", "ai_feedback"],
          },
        },
      });

      const outputText = modelResponse.text?.trim() || "";
      try {
        if (outputText) {
          parsedResult = JSON.parse(outputText);
        }
      } catch {
        console.error("Failed to parse evaluation JSON output:", outputText);
      }
    }

    if (isUsingLocalStore()) {
      cand.aiScore = parsedResult.ai_score;
      cand.aiFeedback = parsedResult.ai_feedback;
      cand.status = "screening";
      saveLocalDb();
      return res.json(cand);
    }

    const [updatedCandidate] = await db
      .update(candidates)
      .set({
        aiScore: parsedResult.ai_score,
        aiFeedback: parsedResult.ai_feedback,
        status: "screening",
      })
      .where(eq(candidates.id, candId))
      .returning();

    res.json(updatedCandidate);
  } catch (error: any) {
    console.error("Candidate screening failure:", error);
    res.status(500).json({ error: "Failed to perform candidate analysis: " + error.message });
  }
});

// 9. Document File Manager (Contracts, IDs)
app.post("/api/documents", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { employeeId, name, type, content } = req.body;
    if (!employeeId || !name || !type) {
      return res.status(400).json({ error: "Missing document specifications" });
    }

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const doc = {
        id: store.nextIds.documents++,
        employeeId: Number(employeeId),
        name,
        type,
        content: content || "Document file record",
        createdAt: new Date().toISOString(),
      };
      store.documents.push(doc);
      saveLocalDb();
      return res.status(201).json(doc);
    }

    const [doc] = await db.insert(documents)
      .values({
        employeeId: Number(employeeId),
        name,
        type,
        content: content || "Mock file representation",
      })
      .returning();

    res.status(201).json(doc);
  } catch (error: any) {
    console.error("File upload mock error:", error);
    res.status(500).json({ error: "Failed to attach document to workforce file" });
  }
});

// 10. HR Concierge Assistant for Employee Support and Admin Insights
app.post("/api/concierge/chat", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { message, chatHistory } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message input is required" });
    }

    const user = req.userSession!;
    
    // Retrieve metrics to ground conversation dynamically
    const employeesList = isUsingLocalStore() ? getLocalDb().employees : await db.select().from(employees);
    const leavesList = isUsingLocalStore() ? getLocalDb().leaves : await db.select().from(leaves);
    const jobsList = isUsingLocalStore() ? getLocalDb().recruitment : await db.select().from(recruitment);

    if (!process.env.GEMINI_API_KEY) {
      const q = String(message).toLowerCase();
      if (q.includes("leave")) {
        const pending = leavesList.filter((l) => l.status === "pending");
        const lines = pending.map((l) => {
          const emp = employeesList.find((e) => e.id === l.employeeId);
          return `- **${emp ? `${emp.firstName} ${emp.lastName}` : `Employee #${l.employeeId}`}**: ${l.leaveType} (${l.startDate} to ${l.endDate}) — ${l.reason}`;
        });
        return res.json({
          reply: lines.length > 0
            ? `There are **${lines.length}** pending leave request(s):\n\n${lines.join("\n")}`
            : "There are currently no pending leave requests.",
        });
      }
      if (q.includes("job") || q.includes("open") || q.includes("recruit")) {
        const openJobs = jobsList.filter((j) => j.status === "open");
        const lines = openJobs.map((j) => `- **${j.title}** (${j.department})`);
        return res.json({
          reply: lines.length > 0
            ? `There are **${lines.length}** open position(s):\n\n${lines.join("\n")}`
            : "There are currently no open job postings.",
        });
      }
      const deptCounts = new Map<string, number>();
      employeesList.forEach((e) => deptCounts.set(e.department, (deptCounts.get(e.department) || 0) + 1));
      const deptLines = Array.from(deptCounts.entries()).map(([d, c]) => `- **${d}**: ${c}`);
      return res.json({
        reply: `**Workforce Summary**\n- Total staff: **${employeesList.length}**\n- Pending leaves: **${leavesList.filter((l) => l.status === "pending").length}**\n- Open roles: **${jobsList.filter((j) => j.status === "open").length}**\n\n**By Department:**\n${deptLines.join("\n")}`,
      });
    }

    // Format current data context summary
    const hrContextSummary = `
      COMPANY CONTEXT DATA:
      Current Date: ${getLocalDateStr()}.
      Total Workforce Size: ${employeesList.length} employees.
      Department Headcounts & Designations:
      ${employeesList.map(e => `- ${e.firstName} ${e.lastName}: ${e.designation} (${e.department}), Status: ${e.status}, Joining Date: ${e.joiningDate}`).join("\n")}
      
      Job Postings Board:
      ${jobsList.map(j => `- ${j.title} in ${j.department} (Status: ${j.status})`).join("\n")}
      
      Active Leave Applications:
      ${leavesList.map(l => {
        const emp = employeesList.find(e => e.id === l.employeeId);
        return `- ${emp ? emp.firstName + ' ' + emp.lastName : 'Employee #' + l.employeeId}: ${l.leaveType} from ${l.startDate} to ${l.endDate} (Status: ${l.status}, Reason: "${l.reason}")`;
      }).join("\n")}
    `;

    const client = getModelClient();
    
    // Configure system guidelines for appropriate user roles
    const chatbotSystemInstruction = `
      You are HR Master Concierge, the organizational portal assistant.
      You assist HR Managers, Admins, and standard employees with their inquiries.
      
      The user logged in is: ${user.name || user.email} (${user.role} role).
      
      GUIDELINES:
      1. Always present accurate data back to user. If they ask about staff lists, headcounts, or vacation requests, refer strictly to the company context summary provided below.
      2. If an employee asks on their own profile, keep explanations friendly, empathetic, and professional.
      3. Do not invent details or files unless they exist in the grounded parameters.
      4. Support standard Markdown summaries, tables, lists, and bold headers in your responses.
      
      ${hrContextSummary}
    `;

    // Build valid history starting from first user turn
    const formattedHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    if (chatHistory && Array.isArray(chatHistory)) {
      for (const turn of chatHistory) {
        if (
          turn &&
          (turn.role === 'user' || turn.role === 'model') &&
          Array.isArray(turn.parts) &&
          turn.parts[0]?.text
        ) {
          if (formattedHistory.length === 0 && turn.role !== 'user') {
            continue;
          }
          formattedHistory.push({
            role: turn.role,
            parts: [{ text: String(turn.parts[0].text) }],
          });
        }
      }
    }

    // Process chat
    const chat = client.chats.create({
      model: "gemini-2.5-flash",
      history: formattedHistory,
      config: {
        systemInstruction: chatbotSystemInstruction,
      },
    });

    const chatResponse = await chat.sendMessage({ message: message });
    res.json({ reply: chatResponse.text });
  } catch (error: any) {
    console.error("HR Concierge operation error:", error);
    res.status(500).json({ error: "HR Concierge offline: " + error.message });
  }
});

// ---------------------------------------------------------
//  VITE & STATIC ASSETS HANDLERS
// ---------------------------------------------------------
async function seedDefaultAccounts() {
  console.log("[HR Master Server] Checking and patching default demo credentials...");
  try {
    const listToSeed = [
      { email: "admin@demo-portal.com", name: "Demo Administrator", role: "admin", pass: "Password123!" },
      { email: "hr@demo-portal.com", name: "Demo HR Specialist", role: "hr", pass: "Password123!" },
      { email: "employee@demo-portal.com", name: "Demo Employee", role: "employee", pass: "Password123!" },
      { email: "sophia.alvarez@company.com", name: "Sophia Alvarez", role: "hr", pass: "Password123!" },
      { email: "liam.patel@company.com", name: "Liam Patel", role: "employee", pass: "Password123!" },
      { email: "jackson.ono@company.com", name: "Jackson Ono", role: "employee", pass: "Password123!" },
      { email: "isabella.garcia@company.com", name: "Isabella Garcia", role: "employee", pass: "Password123!" },
      { email: "chloe.dubois@company.com", name: "Chloe Dubois", role: "employee", pass: "Password123!" },
    ];

    for (const item of listToSeed) {
      const emailLower = item.email.toLowerCase();
      const existing = await db
        .select()
        .from(users)
        .where(eq(users.email, emailLower))
        .limit(1);

      let userIdValue: number;

      if (existing.length === 0) {
        const localUid = `local_seed_${item.role}_${emailLower.split("@")[0]}`;
        const pwdHash = hashPassword(item.pass);
        const [inserted] = await db
          .insert(users)
          .values({
            uid: localUid,
            email: emailLower,
            password: pwdHash,
            name: item.name,
            role: item.role,
          })
          .returning();
        userIdValue = inserted.id;
        console.log(`[HR Master Server] Seeded credential profile: ${emailLower} (${item.role})`);
      } else {
        userIdValue = existing[0].id;
        // Always enforce the password to match Password123! and correct role for demo accounts
        const pwdHash = hashPassword(item.pass);
        await db
          .update(users)
          .set({ password: pwdHash, role: item.role })
          .where(eq(users.id, userIdValue));
        console.log(`[HR Master Server] Reset/verified credential profile: ${emailLower} (${item.role})`);
      }

      // Link match in employees table
      const matchedEmployee = await db
        .select()
        .from(employees)
        .where(eq(employees.email, emailLower))
        .limit(1);

      if (matchedEmployee.length > 0) {
        await db
          .update(employees)
          .set({ userId: userIdValue })
          .where(eq(employees.id, matchedEmployee[0].id));
      }
    }
  } catch (error) {
    console.error("[HR Master Server] Failed seeding demo credentials:", error);
  }
}

export async function startServer() {
  let postgresAvailable = false;
  if (process.env.DATABASE_URL || (process.env.SQL_HOST && process.env.SQL_DB_NAME)) {
    try {
      await db.select({ id: users.id }).from(users).limit(1);
      postgresAvailable = true;
    } catch (err) {
      console.warn("[HR Master Server] PostgreSQL connection failed, falling back to local store:", (err as Error).message);
    }
  }

  if (!postgresAvailable) {
    setUseLocalStore(true);
    getLocalDb();
    console.log("[HR Master Server] Running with local persistent store (data/portal-db.json).");
  } else if (process.env.NODE_ENV !== "production" && process.env.SEED_DEMO_ACCOUNTS === "true") {
    await seedDefaultAccounts();
  }

  if (process.env.NODE_ENV !== "production") {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { host: HOST, middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`[HR Master Server] Full-stack portal running at http://localhost:${PORT}`);
  });
}

export default app;

import { db } from './index.ts';
import { users, employees } from './schema.ts';
import { eq } from 'drizzle-orm';
import { getLocalDb, isUsingLocalStore, saveLocalDb } from './local-store.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const emailLower = (email || '').trim().toLowerCase();

    if (isUsingLocalStore()) {
      const store = getLocalDb();
      const existing = store.users.find((u) => u.uid === uid || (emailLower && u.email.toLowerCase() === emailLower));
      if (existing) {
        return existing;
      }

      const isFirstUser = store.users.length === 0;
      let role = isFirstUser ? 'admin' : 'employee';
      const matchedEmployee = store.employees.find((e) => e.email.toLowerCase() === emailLower);
      if (matchedEmployee && matchedEmployee.department.toLowerCase() === 'hr') {
        role = 'hr';
      }

      const newUser = {
        id: store.nextIds.users++,
        uid,
        email: emailLower,
        password: null,
        role,
        name: displayName || emailLower.split('@')[0] || 'Portal User',
        createdAt: new Date().toISOString(),
      };
      store.users.push(newUser);
      if (matchedEmployee) {
        matchedEmployee.userId = newUser.id;
      }
      saveLocalDb();
      return newUser;
    }

    // 1. Check if user already exists
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      return existing[0];
    }

    // 2. See if there are any existing users to determine if this is the very first user (Admin)
    const allUsers = await db.select({ id: users.id }).from(users).limit(1);
    const isFirstUser = allUsers.length === 0;
    
    // Default role is 'admin' for the first user, 'employee' for others (unless email is matched)
    let role = isFirstUser ? 'admin' : 'employee';

    // 3. See if this user's email exists in the employees list to link and auto-assign role
    const matchedEmployee = await db.select().from(employees).where(eq(employees.email, emailLower)).limit(1);
    if (matchedEmployee.length > 0) {
      // If of HR department, make them HR. Otherwise employee.
      if (matchedEmployee[0].department.toLowerCase() === 'hr') {
        role = 'hr';
      }
    }

    // 4. Create the new user
    const [newUser] = await db.insert(users)
      .values({
        uid,
        email: emailLower,
        name: displayName || emailLower.split('@')[0],
        role,
      })
      .returning();

    // 5. If we found an employee record, link it to this new user's ID
    if (matchedEmployee.length > 0) {
      await db.update(employees)
        .set({ userId: newUser.id })
        .where(eq(employees.id, matchedEmployee[0].id));
    }

    return newUser;
  } catch (error) {
    console.error("Error in getOrCreateUser:", error);
    throw new Error("Failed to synchronize user state", { cause: error });
  }
}

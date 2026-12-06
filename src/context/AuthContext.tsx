import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  User, 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';

interface DbUser {
  uid: string;
  email: string;
  role: string;
  name: string | null;
  employeeProfile: {
    id: number;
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
  } | null;
}

interface AuthContextType {
  user: any | null;
  dbUser: DbUser | null;
  token: string | null;
  loading: boolean;
  login: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, name: string, startRole: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<string | null>;
  updateRole: (role: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  dbUser: null,
  token: null,
  loading: true,
  login: async () => {},
  loginWithEmail: async () => {},
  signUpWithEmail: async () => {},
  logout: async () => {},
  refreshToken: async () => null,
  updateRole: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchDbUser = async (authToken: string) => {
    try {
      const res = await fetch('/api/me', {
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setDbUser(data);
      } else {
        console.error('Failed to resolve DB user identity');
        setDbUser(null);
      }
    } catch (error) {
      console.error('Error fetching synced user:', error);
      setDbUser(null);
    }
  };

  useEffect(() => {
    // 1. Try restoring from localStorage first (for custom email credentials auth)
    const localSavedToken = localStorage.getItem('local_auth_token');
    const localSavedUser = localStorage.getItem('local_auth_user');

    if (localSavedToken && localSavedUser) {
      try {
        const parsedUser = JSON.parse(localSavedUser);
        setUser(parsedUser);
        setToken(localSavedToken);
        fetchDbUser(localSavedToken).finally(() => {
          setLoading(false);
        });
        return;
      } catch (e) {
        console.error('Failed to restore local session', e);
      }
    }

    // 2. Fall back to standard Firebase Auth state stream
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setLoading(true);
      if (currentUser) {
        setUser(currentUser);
        try {
          const idToken = await currentUser.getIdToken();
          setToken(idToken);
          await fetchDbUser(idToken);
        } catch (err) {
          console.error("Error retrieving ID token", err);
          setToken(null);
          setDbUser(null);
        }
      } else {
        setUser(null);
        setToken(null);
        setDbUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      setToken(idToken);
      await fetchDbUser(idToken);
    } catch (error) {
      console.error('Google Sign-In failed:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password })
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Authentication failed');
      }

      const data = await res.json();
      localStorage.setItem('local_auth_token', data.token);
      localStorage.setItem('local_auth_user', JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);
      await fetchDbUser(data.token);
    } catch (error) {
      console.error('Email Sign-In failed:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signUpWithEmail = async (email: string, password: string, name: string, startRole: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, name, role: startRole })
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Registration failed');
      }

      const data = await res.json();
      localStorage.setItem('local_auth_token', data.token);
      localStorage.setItem('local_auth_user', JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);
      await fetchDbUser(data.token);
    } catch (error) {
      console.error('Email Sign-Up failed:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      localStorage.removeItem('local_auth_token');
      localStorage.removeItem('local_auth_user');
      await signOut(auth);
      setToken(null);
      setDbUser(null);
      setUser(null);
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const refreshToken = async () => {
    if (token?.startsWith('local_')) {
      return token;
    }
    if (!auth.currentUser) return null;
    try {
      const refreshedToken = await auth.currentUser.getIdToken(true);
      setToken(refreshedToken);
      return refreshedToken;
    } catch (error) {
      console.error('Error refreshing token:', error);
      return null;
    }
  };

  const updateRole = async (newRole: string) => {
    if (!token) return;
    try {
      const res = await fetch('/api/me/role', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({ role: newRole })
      });
      if (res.ok) {
        await fetchDbUser(token);
      }
    } catch (error) {
      console.error('Error in updateRole:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, dbUser, token, loading, login, loginWithEmail, signUpWithEmail, logout, refreshToken, updateRole }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

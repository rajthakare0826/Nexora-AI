import { useState, useEffect, useMemo, useRef } from "react";
import { 
  Shield, ShieldCheck, Lock, Unlock, Users, Activity, FileText, 
  MessageSquare, Map, Mail, Compass, TrendingUp, Clock, Laptop, 
  Globe, Search, Filter, ArrowUpRight, 
  Sparkles, RefreshCw, Download, Printer, 
  BarChart2, CheckCircle2, AlertTriangle, XCircle, FileSpreadsheet, 
  UserCheck, ShieldAlert, Zap, ChevronRight, AlertCircle,
  Calendar, Ban, UserX, Database
} from "lucide-react";
import { User as FirebaseUser, sendPasswordResetEmail } from "firebase/auth";
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, 
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, 
  Cell
} from "recharts";
import { collection, onSnapshot, query, orderBy, limit, doc, updateDoc } from "firebase/firestore";
import { db, auth } from "../lib/firebase";
import { logActivity, ActivityType } from "../lib/activityLogger";

// Interfaces for our Admin Workspace
interface AdminUserActivity {
  id: string;
  name: string;
  email: string;
  activity: ActivityType | string;
  timestamp: number; // ms
  status: "Success" | "Pending" | "Failed";
  device: "Desktop" | "Mobile" | "Tablet";
  browser: "Chrome" | "Safari" | "Firefox" | "Edge";
  os: "macOS" | "Windows" | "Linux" | "iOS" | "Android";
  details: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  photoUrl?: string;
  role: string;
  status: "Active" | "Suspended";
  joinDate: string;
  joinTimestamp: number;
  totalChats: number;
  totalInterviews: number;
  resumeScore: number;
  roadmapProgress: number;
  isReal?: boolean;
}

interface AdminDashboardProps {
  user: FirebaseUser | null;
  theme?: "light" | "dark";
}

const ADMIN_EMAIL = "rajthakare0826@gmail.com";

function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export default function AdminDashboard({ user, theme = "dark" }: AdminDashboardProps) {
  // Login Gate State (verified against server /api/admin/* or verified Firebase Admin token)
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [manuallyLocked, setManuallyLocked] = useState(false);
  const [adminSetupStatus, setAdminSetupStatus] = useState<{
    loading: boolean;
    needsFirstRunSetup: boolean;
    envConfigured: boolean;
    hasClaimedPasscode: boolean;
  }>({ loading: true, needsFirstRunSetup: false, envConfigured: false, hasClaimedPasscode: false });
  const [passcode, setPasscode] = useState("");
  const [claimPasscode, setClaimPasscode] = useState("");
  const [claimPasscodeConfirm, setClaimPasscodeConfirm] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [adminFirestoreError, setAdminFirestoreError] = useState<string | null>(null);

  // Dashboard Navigation tabs
  const [activeTab, setActiveTab] = useState<"overview" | "users" | "live" | "charts" | "activities" | "excel">("overview");
  const [integrationType, setIntegrationType] = useState<"microsoft" | "google">("microsoft");

  // Microsoft Excel Online Integration State
  interface ContactTicket {
    fullName: string;
    email: string;
    message: string;
    dateTime: string;
    status: string;
    index: number;
  }
  interface MicrosoftConfigState {
    configured: boolean;
    connected: boolean;
    clientId: string;
    clientSecret: string;
    redirectUri: string;
    connectedEmail: string;
    connectedName: string;
    excelFilePath: string;
  }
  const [tickets, setTickets] = useState<ContactTicket[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [contactStatusFilter, setContactStatusFilter] = useState("All");
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [msConfig, setMsConfig] = useState<MicrosoftConfigState>({
    configured: false,
    connected: false,
    clientId: "",
    clientSecret: "",
    redirectUri: "",
    connectedEmail: "",
    connectedName: "",
    excelFilePath: "/CareerPilot_Inquiries.xlsx"
  });
  const [savingMsConfig, setSavingMsConfig] = useState(false);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [updatingTicketIndex, setUpdatingTicketIndex] = useState<number | null>(null);
  const [excelActionSuccess, setExcelActionSuccess] = useState<string | null>(null);
  const [excelActionError, setExcelActionError] = useState<string | null>(null);

  // Google Sheets Integration State
  interface GoogleConfigState {
    configured: boolean;
    connected: boolean;
    clientId: string;
    clientSecret: string;
    redirectUri: string;
    connectedEmail: string;
    connectedName: string;
    spreadsheetId: string;
    spreadsheetName: string;
  }
  const [googleConfig, setGoogleConfig] = useState<GoogleConfigState>({
    configured: false,
    connected: false,
    clientId: "",
    clientSecret: "",
    redirectUri: "",
    connectedEmail: "",
    connectedName: "",
    spreadsheetId: "",
    spreadsheetName: "CareerPilot_Inquiries"
  });
  const [savingGoogleConfig, setSavingGoogleConfig] = useState(false);
  const [isSyncingAllGoogle, setIsSyncingAllGoogle] = useState(false);
  const [googleActionSuccess, setGoogleActionSuccess] = useState<string | null>(null);
  const [googleActionError, setGoogleActionError] = useState<string | null>(null);

  // User Management State
  const [usersSearchQuery, setUsersSearchQuery] = useState("");
  const [usersStatusFilter, setUsersStatusFilter] = useState<"All" | "Active" | "Suspended">("All");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [userActionSuccess, setUserActionSuccess] = useState<string | null>(null);
  const [userActionError, setUserActionError] = useState<string | null>(null);
  const [isResettingPassword, setIsResettingPassword] = useState<string | null>(null); // userId of resetting user

  // Inline confirmation states (avoiding native window.confirm)
  const [confirmDisconnectMs, setConfirmDisconnectMs] = useState(false);
  const [confirmDisconnectGoogle, setConfirmDisconnectGoogle] = useState(false);
  const [confirmPurgeEmail, setConfirmPurgeEmail] = useState<string | null>(null);

  // OAuth popup listener cleanup ref
  const oauthCleanupRef = useRef<(() => void) | null>(null);

  // Search and Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [activityFilter, setActivityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("All"); // All, Today, Yesterday, Week

  // Real-time platform KPIs computed exclusively from Firestore data
  const [systemStats, setSystemStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    newUsersToday: 0,
    totalChats: 0,
    resumesAnalyzed: 0,
    interviewSessions: 0,
    roadmapsGenerated: 0,
    contactSubmissions: 0,
    usersOnlineNow: 0,
    trafficToday: 0,
    successRate: "100%"
  });

  // Live activities database populated from Firestore
  const [activities, setActivities] = useState<AdminUserActivity[]>([]);

  const isVerifiedFirebaseAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );

  const getAdminAuthHeaders = async (extraHeaders: Record<string, string> = {}) => {
    const headers: Record<string, string> = { ...extraHeaders };
    if (adminToken) {
      headers["Authorization"] = `Bearer ${adminToken}`;
    } else if (user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL) {
      const idToken = await user.getIdToken();
      headers["Authorization"] = `Bearer ${idToken}`;
    }
    return headers;
  };

  const handleAdminApiUnauthorized = () => {
    setAdminToken(null);
    setIsAdminAuthenticated(false);
    setLoginError("Administrator session expired. Please authenticate again.");
  };

  // Cleanup any active OAuth popup listener on unmount
  useEffect(() => {
    return () => {
      if (oauthCleanupRef.current) {
        oauthCleanupRef.current();
        oauthCleanupRef.current = null;
      }
    };
  }, []);

  // Load server admin setup status & auto-verify if signed in as verified Firebase Admin
  useEffect(() => {
    let active = true;

    const initAdminStatus = async () => {
      try {
        const res = await fetch("/api/admin/status");
        if (res.ok && active) {
          const data = await res.json();
          setAdminSetupStatus({
            loading: false,
            needsFirstRunSetup: Boolean(data.needsFirstRunSetup),
            envConfigured: Boolean(data.envConfigured),
            hasClaimedPasscode: Boolean(data.hasClaimedPasscode)
          });
        } else if (active) {
          setAdminSetupStatus((prev) => ({ ...prev, loading: false }));
        }
      } catch {
        if (active) {
          setAdminSetupStatus((prev) => ({ ...prev, loading: false }));
        }
      }

      if (!manuallyLocked && user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL) {
        try {
          const idToken = await user.getIdToken();
          const sessRes = await fetch("/api/admin/session", {
            headers: { Authorization: `Bearer ${idToken}` }
          });
          if (sessRes.ok && active) {
            const sessData = await sessRes.json();
            if (sessData.authenticated) {
              setIsAdminAuthenticated(true);
              setLoginError(null);
            }
          }
        } catch {
          // Wait for manual sign-in
        }
      }
    };

    initAdminStatus();
    return () => {
      active = false;
    };
  }, [user, manuallyLocked]);

  // Verify admin session using verified Firebase Admin account
  const handleFirebaseAdminSignIn = async () => {
    if (!user || !user.emailVerified || user.email?.toLowerCase() !== ADMIN_EMAIL) return;
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const idToken = await user.getIdToken(true);
      const res = await fetch("/api/admin/session", {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      const data = await res.json();
      if (res.ok && data.authenticated) {
        setManuallyLocked(false);
        setIsAdminAuthenticated(true);
      } else {
        setLoginError("Firebase administrator verification could not be confirmed.");
      }
    } catch (err: any) {
      setLoginError(err.message || "Unable to verify administrator session.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Handle Admin Auth submission (First-run claim OR Server Passcode verification)
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError(null);

    try {
      if (adminSetupStatus.needsFirstRunSetup) {
        const trimmed = claimPasscode.trim();
        if (trimmed.length < 8) {
          setLoginError("Administrator passcode must be at least 8 characters.");
          return;
        }
        if (trimmed !== claimPasscodeConfirm.trim()) {
          setLoginError("Passcodes do not match.");
          return;
        }
        const res = await fetch("/api/admin/claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ passcode: trimmed })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.token) {
          setLoginError(data.error || "Unable to initialize administrator passcode.");
          return;
        }
        setAdminToken(data.token);
        setAdminSetupStatus((prev) => ({ ...prev, needsFirstRunSetup: false, hasClaimedPasscode: true }));
        setManuallyLocked(false);
        setIsAdminAuthenticated(true);
        setClaimPasscode("");
        setClaimPasscodeConfirm("");
      } else {
        const res = await fetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ passcode })
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409 && data.needsFirstRunSetup) {
          setAdminSetupStatus((prev) => ({ ...prev, needsFirstRunSetup: true }));
          setLoginError("First-run setup is required. Please create an administrator passcode below.");
          return;
        }
        if (!res.ok || !data.token) {
          setLoginError(data.error || "Invalid System Passcode.");
          return;
        }
        setAdminToken(data.token);
        setManuallyLocked(false);
        setIsAdminAuthenticated(true);
        setPasscode("");
      }
    } catch (err: any) {
      setLoginError(err.message || "Authentication request failed.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Real-time Firestore listener for activities feed and live metric computation
  useEffect(() => {
    if (!isAdminAuthenticated || !isVerifiedFirebaseAdmin) return;

    setAdminFirestoreError(null);
    const pathForOnSnapshot = "activities";
    const q = query(collection(db, pathForOnSnapshot), orderBy("timestamp", "desc"), limit(200));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched: AdminUserActivity[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        fetched.push({
          id: docSnap.id,
          name: data.name || "Candidate",
          email: data.email || "guest@nexora.io",
          activity: data.activity || "AI Chat",
          timestamp: data.timestamp || Date.now(),
          status: data.status || "Success",
          device: data.device || "Desktop",
          browser: data.browser || "Chrome",
          os: data.os || "Windows",
          details: data.details || ""
        });
      });

      setActivities(fetched);

      // Build candidate directory exclusively from verified Firestore telemetry
      try {
        const overridesStr = localStorage.getItem("nexora_admin_user_overrides");
        const overrides = overridesStr ? JSON.parse(overridesStr) : {};

        const realEmails = Array.from(
          new Set(fetched.map(a => a.email.toLowerCase()).filter(e => e && e.includes("@")))
        ).filter(email => !overrides[email]?.deleted);

        const realUsers: AdminUser[] = realEmails.map((email, idx) => {
          const userEvents = fetched.filter(a => a.email.toLowerCase() === email);
          const mostRecentEvent = userEvents[0];
          const earliestEvent = userEvents[userEvents.length - 1];

          let parsedScore = 0;
          let parsedRoadmap = 0;
          let parsedRole = "Candidate";

          userEvents.forEach(ev => {
            const matchScore = ev.details.match(/ATS Score:\s*(\d+)%/i);
            if (matchScore) parsedScore = Math.max(parsedScore, parseInt(matchScore[1], 10));

            const matchReadiness = ev.details.match(/Readiness Score:\s*(\d+)%/i);
            if (matchReadiness) parsedScore = Math.max(parsedScore, parseInt(matchReadiness[1], 10));

            if (ev.activity === "Career Roadmap Generated") {
              parsedRoadmap = 100;
              const matchRole = ev.details.match(/roadmap for:\s*"([^"]+)"/i) || ev.details.match(/objective:\s*"([^"]+)"/i);
              if (matchRole) parsedRole = matchRole[1];
            }
          });

          const chatCount = userEvents.filter(a => a.activity === "AI Chat").length;
          const interviewCount = userEvents.filter(a => a.activity === "Interview Started").length;

          return {
            id: `usr-real-${idx}`,
            name: mostRecentEvent.name || "Registered Candidate",
            email,
            role: parsedRole,
            status: overrides[email]?.status || "Active",
            joinDate: new Date(earliestEvent.timestamp).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }),
            joinTimestamp: earliestEvent.timestamp,
            totalChats: chatCount,
            totalInterviews: interviewCount,
            resumeScore: parsedScore,
            roadmapProgress: parsedRoadmap,
            isReal: true
          };
        });

        setAdminUsers(realUsers);

        setSelectedUser(curr => {
          if (!curr) return null;
          return realUsers.find(u => u.email.toLowerCase() === curr.email.toLowerCase()) || null;
        });
      } catch (err) {
        console.error("Error compiling admin users list:", err);
      }

      // Compute KPIs directly from live Firestore telemetry
      const now = Date.now();
      const oneDayAgo = now - 24 * 3600000;
      const fiveMinsAgo = now - 5 * 60000;

      const uniqueUsers = new Set(fetched.map(a => a.email.toLowerCase()).filter(Boolean));
      const active24hUsers = new Set(fetched.filter(a => a.timestamp >= oneDayAgo).map(a => a.email.toLowerCase()));
      const onlineUsers = new Set(fetched.filter(a => a.timestamp >= fiveMinsAgo).map(a => a.email.toLowerCase()));
      const successCount = fetched.filter(a => a.status === "Success").length;

      setSystemStats(prev => ({
        ...prev,
        totalUsers: uniqueUsers.size,
        activeUsers: active24hUsers.size,
        newUsersToday: fetched.filter(a => a.activity === "New User Registered" && a.timestamp >= oneDayAgo).length,
        totalChats: fetched.filter(a => a.activity === "AI Chat").length,
        resumesAnalyzed: fetched.filter(a => a.activity === "Resume Analyzed").length,
        interviewSessions: fetched.filter(a => a.activity === "Interview Started").length,
        roadmapsGenerated: fetched.filter(a => a.activity === "Career Roadmap Generated").length,
        usersOnlineNow: onlineUsers.size,
        trafficToday: fetched.filter(a => a.timestamp >= oneDayAgo).length,
        successRate: fetched.length > 0 ? `${Math.round((successCount / fetched.length) * 100)}%` : "100%"
      }));
    }, (error) => {
      console.error("Firestore onSnapshot error inside AdminDashboard:", error);
      setAdminFirestoreError("Unable to read live Firestore activities. Verify your sign-in permissions.");
    });

    return () => unsubscribe();
  }, [isAdminAuthenticated, isVerifiedFirebaseAdmin]);

  // Real-time Firestore listener for "contacts" collection
  useEffect(() => {
    if (!isAdminAuthenticated || !isVerifiedFirebaseAdmin) return;

    const pathForOnSnapshot = "contacts";
    const q = query(collection(db, pathForOnSnapshot), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched: any[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        fetched.push({
          id: docSnap.id,
          fullName: data.fullName || "",
          email: data.email || "",
          subject: data.subject || "General Inquiry",
          message: data.message || "",
          createdAt: data.createdAt ? (data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt)) : new Date(),
          status: data.status || "New"
        });
      });

      setContacts(fetched);
      setSystemStats(prev => ({
        ...prev,
        contactSubmissions: fetched.length
      }));
    }, (error) => {
      console.error("Firestore onSnapshot error inside AdminDashboard contacts:", error);
      setAdminFirestoreError("Unable to read Firestore contacts stream. Check administrator sign-in.");
    });

    return () => unsubscribe();
  }, [isAdminAuthenticated, isVerifiedFirebaseAdmin]);

  // Log out Admin
  const handleAdminLogout = () => {
    setAdminToken(null);
    setPasscode("");
    setManuallyLocked(true);
    setIsAdminAuthenticated(false);
  };

  // Microsoft Excel Online Sync Operations
  const fetchMsConfig = async () => {
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/microsoft/config", { headers });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setMsConfig(prev => ({ ...prev, ...data }));
    } catch (err: any) {
      console.error("Error loading Microsoft config:", err);
    }
  };

  const fetchContactTickets = async () => {
    setLoadingTickets(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/contact/submissions", { headers });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setTickets(data.submissions || []);
    } catch (err: any) {
      console.error("Error loading contact tickets:", err);
    } finally {
      setLoadingTickets(false);
    }
  };

  const handleUpdateTicketStatus = async (index: number, _currentStatus: string, newStatus: string, meta?: { id?: string; email?: string; message?: string }) => {
    if (updatingTicketIndex !== null) return;
    setUpdatingTicketIndex(index);
    try {
      const headers = await getAdminAuthHeaders({ "Content-Type": "application/json" });
      const res = await fetch("/api/contact/update-status", {
        method: "PATCH",
        headers,
        body: JSON.stringify({ index, status: newStatus, ...meta })
      });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setTickets(prev => prev.map((t) => (t.index === index ? { ...t, status: newStatus } : t)));
        setExcelActionSuccess(`Successfully updated ticket status to "${newStatus}"!`);
        setTimeout(() => setExcelActionSuccess(null), 4000);
      } else {
        throw new Error(data.error || "Spreadsheet write rejected. Verify OneDrive permissions.");
      }
    } catch (err: any) {
      setExcelActionError(`Failed to update status: ${err.message}`);
      setTimeout(() => setExcelActionError(null), 5000);
    } finally {
      setUpdatingTicketIndex(null);
    }
  };

  // Update contact status in Firestore contacts collection & server/spreadsheet store
  const handleUpdateContactStatus = async (contactId: string, newStatus: string) => {
    try {
      const contactRef = doc(db, "contacts", contactId);
      await updateDoc(contactRef, { status: newStatus });

      const contactObj = contacts.find(c => c.id === contactId);
      const matchedTicket = contactObj
        ? tickets.find(
            t => t.email.trim().toLowerCase() === contactObj.email.trim().toLowerCase() &&
                 t.message.trim().toLowerCase() === contactObj.message.trim().toLowerCase()
          )
        : undefined;

      await handleUpdateTicketStatus(
        matchedTicket && matchedTicket.index >= 0 ? matchedTicket.index : -1,
        matchedTicket?.status || "",
        newStatus,
        { id: contactId, email: contactObj?.email, message: contactObj?.message }
      );

      logActivity({
        activity: "Admin Action",
        details: `Updated status of contact "${contactId}" to "${newStatus}".`,
        status: "Success"
      }).catch(err => console.error(err));
    } catch (err: any) {
      setExcelActionError(err.message || "Failed to update contact status.");
      setTimeout(() => setExcelActionError(null), 5000);
    }
  };

  const handleSaveMsConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMsConfig(true);
    try {
      const headers = await getAdminAuthHeaders({ "Content-Type": "application/json" });
      const res = await fetch("/api/microsoft/config", {
        method: "POST",
        headers,
        body: JSON.stringify({
          clientId: msConfig.clientId.trim(),
          clientSecret: msConfig.clientSecret.trim(),
          redirectUri: msConfig.redirectUri.trim() || `${window.location.origin}/api/microsoft/callback`,
          excelFilePath: msConfig.excelFilePath.trim()
        })
      });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setExcelActionSuccess("Microsoft Application credentials saved successfully!");
        fetchMsConfig();
        setTimeout(() => setExcelActionSuccess(null), 4000);
      } else {
        throw new Error(data.error || "Save rejected by backend");
      }
    } catch (err: any) {
      setExcelActionError(`Failed to save config: ${err.message}`);
      setTimeout(() => setExcelActionError(null), 5000);
    } finally {
      setSavingMsConfig(false);
    }
  };

  const handleConnectMs = async () => {
    try {
      const redirectUri = msConfig.redirectUri || `${window.location.origin}/api/microsoft/callback`;
      const headers = await getAdminAuthHeaders();
      const res = await fetch(`/api/microsoft/auth?redirectUri=${encodeURIComponent(redirectUri)}`, { headers });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Ensure credentials are saved before connecting.");
      }
      const data = await res.json();

      if (data.authUrl) {
        const width = 600;
        const height = 650;
        const left = window.screen.width / 2 - width / 2;
        const top = window.screen.height / 2 - height / 2;
        const popup = window.open(
          data.authUrl,
          "microsoft-oauth",
          `width=${width},height=${height},left=${left},top=${top},status=no,resizable=yes`
        );

        if (popup) {
          if (oauthCleanupRef.current) {
            oauthCleanupRef.current();
          }
          let closedCheckInterval: ReturnType<typeof setInterval> | null = null;
          const cleanup = () => {
            window.removeEventListener("message", messageListener);
            if (closedCheckInterval) {
              clearInterval(closedCheckInterval);
              closedCheckInterval = null;
            }
          };
          const messageListener = (event: MessageEvent) => {
            if (event.origin !== window.location.origin) return;
            if (event.data?.type === "MICROSOFT_AUTH_SUCCESS") {
              setExcelActionSuccess("Microsoft Excel integration connected and validated successfully!");
              fetchMsConfig();
              fetchContactTickets();
              setTimeout(() => setExcelActionSuccess(null), 5000);
              cleanup();
              oauthCleanupRef.current = null;
            }
          };
          window.addEventListener("message", messageListener);
          closedCheckInterval = setInterval(() => {
            if (popup.closed) {
              cleanup();
              oauthCleanupRef.current = null;
            }
          }, 500);
          oauthCleanupRef.current = cleanup;
        } else {
          window.location.href = data.authUrl;
        }
      } else {
        throw new Error("Auth URL request failed.");
      }
    } catch (err: any) {
      setExcelActionError(`Microsoft login initialization error: ${err.message}`);
      setTimeout(() => setExcelActionError(null), 5000);
    }
  };

  const handleDisconnectMs = async () => {
    setConfirmDisconnectMs(false);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/microsoft/disconnect", { method: "POST", headers });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setExcelActionSuccess("Microsoft Excel integration disconnected.");
        setMsConfig(prev => ({
          ...prev,
          connected: false,
          connectedEmail: "",
          connectedName: ""
        }));
        setTimeout(() => setExcelActionSuccess(null), 4000);
      } else {
        throw new Error(data.error || "Failed to disconnect Microsoft integration.");
      }
    } catch (err: any) {
      setExcelActionError(`Disconnection error: ${err.message}`);
      setTimeout(() => setExcelActionError(null), 5000);
    }
  };

  const handleBulkSync = async () => {
    setIsSyncingAll(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/microsoft/sync-all", { method: "POST", headers });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setExcelActionSuccess(`Excel spreadsheet successfully synchronized! ${data.syncedCount} offline contact forms uploaded.`);
        fetchContactTickets();
        setTimeout(() => setExcelActionSuccess(null), 5000);
      } else {
        throw new Error(data.error || "Sync failed");
      }
    } catch (err: any) {
      setExcelActionError(`Bulk synchronization failure: ${err.message}`);
      setTimeout(() => setExcelActionError(null), 5000);
    } finally {
      setIsSyncingAll(false);
    }
  };

  // Google Sheets Sync Operations
  const fetchGoogleConfig = async () => {
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/google/config", { headers });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setGoogleConfig(prev => ({ ...prev, ...data }));
    } catch (err: any) {
      console.error("Error loading Google Sheets config:", err);
    }
  };

  const handleSaveGoogleConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoogleConfig(true);
    try {
      const headers = await getAdminAuthHeaders({ "Content-Type": "application/json" });
      const res = await fetch("/api/google/config", {
        method: "POST",
        headers,
        body: JSON.stringify({
          clientId: googleConfig.clientId.trim(),
          clientSecret: googleConfig.clientSecret.trim(),
          redirectUri: googleConfig.redirectUri.trim() || `${window.location.origin}/api/google/callback`,
          spreadsheetName: googleConfig.spreadsheetName.trim()
        })
      });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setGoogleActionSuccess("Google Sheets credentials saved successfully!");
        fetchGoogleConfig();
        setTimeout(() => setGoogleActionSuccess(null), 4000);
      } else {
        throw new Error(data.error || "Save rejected by backend");
      }
    } catch (err: any) {
      setGoogleActionError(`Failed to save config: ${err.message}`);
      setTimeout(() => setGoogleActionError(null), 5000);
    } finally {
      setSavingGoogleConfig(false);
    }
  };

  const handleConnectGoogle = async () => {
    try {
      const redirectUri = googleConfig.redirectUri || `${window.location.origin}/api/google/callback`;
      const headers = await getAdminAuthHeaders();
      const res = await fetch(`/api/google/auth?redirectUri=${encodeURIComponent(redirectUri)}`, { headers });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Ensure credentials are saved before connecting.");
      }
      const data = await res.json();

      if (data.authUrl) {
        const width = 600;
        const height = 650;
        const left = window.screen.width / 2 - width / 2;
        const top = window.screen.height / 2 - height / 2;
        const popup = window.open(
          data.authUrl,
          "google-oauth",
          `width=${width},height=${height},left=${left},top=${top},status=no,resizable=yes`
        );

        if (popup) {
          if (oauthCleanupRef.current) {
            oauthCleanupRef.current();
          }
          let closedCheckInterval: ReturnType<typeof setInterval> | null = null;
          const cleanup = () => {
            window.removeEventListener("message", messageListener);
            if (closedCheckInterval) {
              clearInterval(closedCheckInterval);
              closedCheckInterval = null;
            }
          };
          const messageListener = (event: MessageEvent) => {
            if (event.origin !== window.location.origin) return;
            if (event.data?.type === "GOOGLE_AUTH_SUCCESS") {
              setGoogleActionSuccess("Google Sheets integration connected and validated successfully!");
              fetchGoogleConfig();
              setTimeout(() => setGoogleActionSuccess(null), 5000);
              cleanup();
              oauthCleanupRef.current = null;
            }
          };
          window.addEventListener("message", messageListener);
          closedCheckInterval = setInterval(() => {
            if (popup.closed) {
              cleanup();
              oauthCleanupRef.current = null;
            }
          }, 500);
          oauthCleanupRef.current = cleanup;
        } else {
          window.location.href = data.authUrl;
        }
      } else {
        throw new Error("Auth URL request failed.");
      }
    } catch (err: any) {
      setGoogleActionError(`Google login initialization error: ${err.message}`);
      setTimeout(() => setGoogleActionError(null), 5000);
    }
  };

  const handleDisconnectGoogle = async () => {
    setConfirmDisconnectGoogle(false);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/google/disconnect", { method: "POST", headers });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setGoogleActionSuccess("Google Sheets integration disconnected.");
        setGoogleConfig(prev => ({
          ...prev,
          connected: false,
          connectedEmail: "",
          connectedName: ""
        }));
        setTimeout(() => setGoogleActionSuccess(null), 4000);
      } else {
        throw new Error(data.error || "Failed to disconnect Google Sheets.");
      }
    } catch (err: any) {
      setGoogleActionError(`Disconnection error: ${err.message}`);
      setTimeout(() => setGoogleActionError(null), 5000);
    }
  };

  const handleBulkSyncGoogle = async () => {
    setIsSyncingAllGoogle(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch("/api/google/sync-all", { method: "POST", headers });
      if (res.status === 401) {
        handleAdminApiUnauthorized();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setGoogleActionSuccess(`Google Sheet successfully synchronized! ${data.syncedCount ?? 0} contact forms uploaded.`);
        setTimeout(() => setGoogleActionSuccess(null), 5000);
      } else {
        throw new Error(data.error || "Sync failed");
      }
    } catch (err: any) {
      setGoogleActionError(`Bulk synchronization failure: ${err.message}`);
      setTimeout(() => setGoogleActionError(null), 5000);
    } finally {
      setIsSyncingAllGoogle(false);
    }
  };

  useEffect(() => {
    if (isAdminAuthenticated) {
      fetchMsConfig();
      fetchGoogleConfig();
      fetchContactTickets();

      const ticketInterval = setInterval(() => {
        fetchContactTickets();
      }, 15000);
      return () => clearInterval(ticketInterval);
    }
  }, [isAdminAuthenticated, adminToken]);

  // User Administration Operations
  const handleSuspendUser = (userToSuspend: AdminUser) => {
    try {
      const overridesStr = localStorage.getItem("nexora_admin_user_overrides");
      const overrides = overridesStr ? JSON.parse(overridesStr) : {};

      overrides[userToSuspend.email] = {
        ...overrides[userToSuspend.email],
        status: "Suspended"
      };

      localStorage.setItem("nexora_admin_user_overrides", JSON.stringify(overrides));

      if (selectedUser?.email === userToSuspend.email) {
        setSelectedUser(prev => prev ? { ...prev, status: "Suspended" } : null);
      }

      setAdminUsers(prev => prev.map(u => u.email === userToSuspend.email ? { ...u, status: "Suspended" } : u));

      setUserActionSuccess(`Successfully suspended account display status for ${userToSuspend.name}`);
      setTimeout(() => setUserActionSuccess(null), 5000);

      logActivity({
        activity: "Admin Action",
        details: `Updated status to Suspended for user ${userToSuspend.email}.`,
        status: "Success"
      }).catch(err => console.error(err));
    } catch (err: any) {
      setUserActionError(`Suspension failure: ${err.message}`);
    }
  };

  const handleActivateUser = (userToActivate: AdminUser) => {
    try {
      const overridesStr = localStorage.getItem("nexora_admin_user_overrides");
      const overrides = overridesStr ? JSON.parse(overridesStr) : {};

      overrides[userToActivate.email] = {
        ...overrides[userToActivate.email],
        status: "Active"
      };

      localStorage.setItem("nexora_admin_user_overrides", JSON.stringify(overrides));

      if (selectedUser?.email === userToActivate.email) {
        setSelectedUser(prev => prev ? { ...prev, status: "Active" } : null);
      }

      setAdminUsers(prev => prev.map(u => u.email === userToActivate.email ? { ...u, status: "Active" } : u));

      setUserActionSuccess(`Successfully restored Active status for ${userToActivate.name}`);
      setTimeout(() => setUserActionSuccess(null), 5000);

      logActivity({
        activity: "Admin Action",
        details: `Restored Active status for user ${userToActivate.email}.`,
        status: "Success"
      }).catch(err => console.error(err));
    } catch (err: any) {
      setUserActionError(`Activation failure: ${err.message}`);
    }
  };

  const handleDeleteUser = (userToDelete: AdminUser) => {
    try {
      const overridesStr = localStorage.getItem("nexora_admin_user_overrides");
      const overrides = overridesStr ? JSON.parse(overridesStr) : {};

      overrides[userToDelete.email] = {
        ...overrides[userToDelete.email],
        deleted: true
      };

      localStorage.setItem("nexora_admin_user_overrides", JSON.stringify(overrides));
      setConfirmPurgeEmail(null);

      if (selectedUser?.email === userToDelete.email) {
        setSelectedUser(null);
      }

      setAdminUsers(prev => prev.filter(u => u.email !== userToDelete.email));

      setUserActionSuccess(`Removed candidate ${userToDelete.name} from directory view.`);
      setTimeout(() => setUserActionSuccess(null), 5000);

      logActivity({
        activity: "Admin Action",
        details: `Hidden candidate record ${userToDelete.email} from directory.`,
        status: "Success"
      }).catch(err => console.error(err));
    } catch (err: any) {
      setUserActionError(`Removal failure: ${err.message}`);
    }
  };

  const handleResetPassword = async (userToReset: AdminUser) => {
    setIsResettingPassword(userToReset.id);
    setUserActionSuccess(null);
    setUserActionError(null);

    try {
      await sendPasswordResetEmail(auth, userToReset.email);
      setUserActionSuccess(`Password reset email dispatched via Firebase Auth to: ${userToReset.email}`);
      setTimeout(() => setUserActionSuccess(null), 5000);

      logActivity({
        activity: "Admin Action",
        details: `Dispatched Firebase password reset email to ${userToReset.email}.`,
        status: "Success"
      }).catch(err => console.error(err));
    } catch (err: any) {
      setUserActionError(err.message || `Failed to dispatch password reset to ${userToReset.email}.`);
      setTimeout(() => setUserActionError(null), 5000);
    } finally {
      setIsResettingPassword(null);
    }
  };

  // Rolling 7-day charts computed dynamically from real Firestore activities
  const growthData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const seenEmails = new Set<string>();

    const earliestTime = today.getTime() - 6 * 86400000;
    activities.forEach(a => {
      if (a.timestamp < earliestTime && a.email) {
        seenEmails.add(a.email.toLowerCase());
      }
    });

    const buckets = [];
    for (let offset = 6; offset >= 0; offset--) {
      const dayStart = new Date(today.getTime() - offset * 86400000);
      const dayEnd = dayStart.getTime() + 86400000;
      const dayEvents = activities.filter(a => a.timestamp >= dayStart.getTime() && a.timestamp < dayEnd);
      dayEvents.forEach(a => {
        if (a.email) seenEmails.add(a.email.toLowerCase());
      });
      buckets.push({
        name: offset === 0 ? "Today" : dayStart.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        users: seenEmails.size,
        visitors: dayEvents.length
      });
    }
    return buckets;
  }, [activities]);

  const dailyActiveUsersData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const buckets = [];
    for (let offset = 6; offset >= 0; offset--) {
      const dayStart = new Date(today.getTime() - offset * 86400000);
      const dayEnd = dayStart.getTime() + 86400000;
      const uniqueEmails = new Set(
        activities
          .filter(a => a.timestamp >= dayStart.getTime() && a.timestamp < dayEnd && a.email)
          .map(a => a.email.toLowerCase())
      );
      buckets.push({
        name: offset === 0 ? "Today" : dayStart.toLocaleDateString("en-US", { weekday: "short" }),
        active: uniqueEmails.size
      });
    }
    return buckets;
  }, [activities]);

  const toolUsageData = useMemo(() => [
    { name: "Resume", value: systemStats.resumesAnalyzed, color: "#3B82F6" },
    { name: "Roadmap", value: systemStats.roadmapsGenerated, color: "#8B5CF6" },
    { name: "Interviews", value: systemStats.interviewSessions, color: "#10B981" },
    { name: "Chats", value: systemStats.totalChats, color: "#EC4899" },
    { name: "Contacts", value: systemStats.contactSubmissions, color: "#F59E0B" }
  ], [systemStats]);

  // Real device, browser, and OS counts without fabricated fallback constants
  const devicePieData = useMemo(() => [
    { name: "Desktop", value: activities.filter(a => a.device === "Desktop").length, color: "#4F46E5" },
    { name: "Mobile", value: activities.filter(a => a.device === "Mobile").length, color: "#8B5CF6" },
    { name: "Tablet", value: activities.filter(a => a.device === "Tablet").length, color: "#10B981" }
  ], [activities]);

  const browserPieData = useMemo(() => [
    { name: "Chrome", value: activities.filter(a => a.browser === "Chrome").length, color: "#3B82F6" },
    { name: "Safari", value: activities.filter(a => a.browser === "Safari").length, color: "#EC4899" },
    { name: "Firefox", value: activities.filter(a => a.browser === "Firefox").length, color: "#F59E0B" },
    { name: "Edge", value: activities.filter(a => a.browser === "Edge").length, color: "#10B981" }
  ], [activities]);

  const osPieData = useMemo(() => [
    { name: "macOS", value: activities.filter(a => a.os === "macOS").length, color: "#4F46E5" },
    { name: "Windows", value: activities.filter(a => a.os === "Windows").length, color: "#0EA5E9" },
    { name: "Linux", value: activities.filter(a => a.os === "Linux").length, color: "#F59E0B" },
    { name: "iOS", value: activities.filter(a => a.os === "iOS").length, color: "#8B5CF6" },
    { name: "Android", value: activities.filter(a => a.os === "Android").length, color: "#10B981" }
  ], [activities]);

  // Filtering search results
  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      // 1. Search Query
      const queryLower = searchQuery.toLowerCase().trim();
      const matchesSearch = queryLower === "" || 
        act.name.toLowerCase().includes(queryLower) ||
        act.email.toLowerCase().includes(queryLower) ||
        act.activity.toLowerCase().includes(queryLower) ||
        act.details.toLowerCase().includes(queryLower);

      // 2. Activity Type Filter
      let matchesActivity = true;
      if (activityFilter !== "All") {
        if (activityFilter === "Resume") matchesActivity = act.activity.includes("Resume");
        else if (activityFilter === "Interview") matchesActivity = act.activity.includes("Interview");
        else if (activityFilter === "Roadmap") matchesActivity = act.activity.includes("Roadmap");
        else if (activityFilter === "Chat") matchesActivity = act.activity.includes("Chat");
        else if (activityFilter === "Contact") matchesActivity = act.activity.includes("Contact");
        else if (activityFilter === "Registered") matchesActivity = act.activity.includes("Registered");
      }

      // 3. Status Filter
      const matchesStatus = statusFilter === "All" || act.status === statusFilter;

      // 4. Date Filter
      let matchesDate = true;
      const hoursDiff = (Date.now() - act.timestamp) / 3600000;
      if (dateFilter === "Today") {
        matchesDate = hoursDiff <= 24;
      } else if (dateFilter === "Yesterday") {
        matchesDate = hoursDiff > 24 && hoursDiff <= 48;
      } else if (dateFilter === "Week") {
        matchesDate = hoursDiff <= 168;
      }

      return matchesSearch && matchesActivity && matchesStatus && matchesDate;
    });
  }, [activities, searchQuery, activityFilter, statusFilter, dateFilter]);

  // Filtering user management grid
  const filteredUsers = useMemo(() => {
    return adminUsers.filter((u) => {
      const queryLower = usersSearchQuery.toLowerCase().trim();
      const matchesSearch = queryLower === "" ||
        u.name.toLowerCase().includes(queryLower) ||
        u.email.toLowerCase().includes(queryLower) ||
        u.role.toLowerCase().includes(queryLower);

      const matchesStatus = usersStatusFilter === "All" || u.status === usersStatusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [adminUsers, usersSearchQuery, usersStatusFilter]);

  // EXPORT UTILITIES
  const exportToCSV = () => {
    const headers = ["ID", "Name", "Email", "Activity", "Timestamp", "Status", "Device", "Browser", "OS", "Details"];
    const csvEscape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filteredActivities.map(act => [
      csvEscape(act.id),
      csvEscape(act.name),
      csvEscape(act.email),
      csvEscape(act.activity),
      csvEscape(new Date(act.timestamp).toISOString()),
      csvEscape(act.status),
      csvEscape(act.device),
      csvEscape(act.browser),
      csvEscape(act.os),
      csvEscape(act.details)
    ]);

    const csvString = [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Nexora_Admin_Telemetry_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportToExcel = () => {
    let xmlContent = `<?xml version="1.0"?>
    <Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
     xmlns:o="urn:schemas-microsoft-com:office:office"
     xmlns:x="urn:schemas-microsoft-com:office:excel"
     xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
     xmlns:html="http://www.w3.org/TR/REC-html40">
     <Worksheet ss:Name="Telemetry Logs">
      <Table>
       <Row>
        <Cell><Data ss:Type="String">Activity ID</Data></Cell>
        <Cell><Data ss:Type="String">Candidate Name</Data></Cell>
        <Cell><Data ss:Type="String">Email Address</Data></Cell>
        <Cell><Data ss:Type="String">Action Logged</Data></Cell>
        <Cell><Data ss:Type="String">Timestamp</Data></Cell>
        <Cell><Data ss:Type="String">Execution Status</Data></Cell>
        <Cell><Data ss:Type="String">Device Platform</Data></Cell>
        <Cell><Data ss:Type="String">Browser Agent</Data></Cell>
        <Cell><Data ss:Type="String">Operating System</Data></Cell>
        <Cell><Data ss:Type="String">System Context details</Data></Cell>
       </Row>`;

    filteredActivities.forEach(act => {
      xmlContent += `
       <Row>
        <Cell><Data ss:Type="String">${escapeXml(act.id)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(act.name)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(act.email)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(act.activity)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(new Date(act.timestamp).toISOString())}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(act.status)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(act.device)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(act.browser)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(act.os)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(act.details)}</Data></Cell>
       </Row>`;
    });

    xmlContent += `
      </Table>
     </Worksheet>
    </Workbook>`;

    const blob = new Blob([xmlContent], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Nexora_Admin_Telemetry_${Date.now()}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportToPDF = () => {
    // Elegant system print optimization trigger
    window.print();
  };

  // Custom Chart Tooltip styling
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/95 dark:bg-slate-950/95 border border-slate-200 dark:border-white/10 rounded-xl p-3 shadow-2xl backdrop-blur-md">
          <p className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider">{label}</p>
          {payload.map((p: any, idx: number) => (
            <div key={idx} className="flex items-center gap-2 mt-1.5">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color || p.fill }} />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {p.name}: <strong className="text-slate-900 dark:text-white font-mono">{p.value}</strong>
              </p>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  // RENDER ADMIN GATEWAY SCREEN
  if (!isAdminAuthenticated) {
    return (
      <div className="w-full text-slate-900 dark:text-white bg-slate-50 dark:bg-[#030712] min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full bg-indigo-500/10 blur-[130px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-purple-500/10 blur-[130px] pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-7xl h-full opacity-[0.04] dark:opacity-[0.02] bg-[radial-gradient(#0f172a_1px,transparent_1px)] dark:bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />

        <div className="w-full max-w-md relative z-10 animate-fade-in">
          <div className="glass-panel p-8 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/40 relative overflow-hidden shadow-2xl shadow-indigo-500/5">
            <div className="flex flex-col items-center text-center mb-7">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20 mb-4">
                <Shield className="w-7 h-7" />
              </div>
              <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 uppercase font-black tracking-widest">
                Nexora Security Operations
              </span>
              <h1 className="font-display font-black text-2xl text-slate-900 dark:text-white mt-1">
                {adminSetupStatus.needsFirstRunSetup ? "Initialize Admin Portal" : "Super Admin Portal"}
              </h1>
              <p className="text-slate-600 dark:text-slate-400 text-xs mt-1.5 max-w-xs leading-relaxed">
                {adminSetupStatus.needsFirstRunSetup
                  ? "Create a server-hashed administrator passcode (minimum 8 characters) to lock this portal."
                  : "Authenticate with your server administrator passcode or verified administrator Firebase account."}
              </p>
            </div>

            {isVerifiedFirebaseAdmin && (
              <div className="mb-6 pb-6 border-b border-slate-200 dark:border-white/5">
                <button
                  type="button"
                  onClick={handleFirebaseAdminSignIn}
                  disabled={isLoggingIn}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/15 flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Continue as Verified Admin ({ADMIN_EMAIL})
                </button>
              </div>
            )}

            <form onSubmit={handleAdminLogin} className="space-y-4">
              {adminSetupStatus.needsFirstRunSetup ? (
                <>
                  <div>
                    <label className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1.5 tracking-wider">
                      New Admin Passcode (Min 8 chars)
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-3 flex items-center text-slate-500 pointer-events-none">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={claimPasscode}
                        onChange={(e) => setClaimPasscode(e.target.value)}
                        placeholder="Create strong passcode"
                        className="w-full pl-10 pr-3.5 py-3 rounded-xl glass-input text-xs focus:border-indigo-500/50"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1.5 tracking-wider">
                      Confirm Passcode
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-3 flex items-center text-slate-500 pointer-events-none">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={claimPasscodeConfirm}
                        onChange={(e) => setClaimPasscodeConfirm(e.target.value)}
                        placeholder="Confirm passcode"
                        className="w-full pl-10 pr-3.5 py-3 rounded-xl glass-input text-xs focus:border-indigo-500/50"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1.5 tracking-wider">
                    System Passcode
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-3 flex items-center text-slate-500 pointer-events-none">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type="password"
                      required
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="Enter administrator passcode"
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl glass-input text-xs focus:border-indigo-500/50"
                    />
                  </div>
                </div>
              )}

              {loginError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-xs text-rose-700 dark:text-rose-400 flex items-start gap-2 animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn || adminSetupStatus.loading}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg shadow-indigo-500/10 flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
              >
                {isLoggingIn ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Verifying Access...
                  </>
                ) : (
                  <>
                    <Unlock className="w-4 h-4" />
                    {adminSetupStatus.needsFirstRunSetup ? "Claim Passcode & Unlock" : "Authorize Session"}
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // RENDER SUPER ADMIN DASHBOARD PANEL
  return (
    <div className="w-full text-slate-900 dark:text-white bg-slate-50 dark:bg-[#030712] min-h-screen pb-16">
      <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-6">

        {/* Dashboard Header Panel */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/5 pb-6 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 text-xs text-purple-700 dark:text-purple-400 font-semibold tracking-wide mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified Admin Session Active
            </div>
            <h1 className="font-display font-black text-2xl sm:text-3xl tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
              <ShieldAlert className="w-8 h-8 text-indigo-600 dark:text-indigo-500" />
              Super Admin Control Console
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-sm mt-1 max-w-xl">
              Platform administration, live Firestore telemetry, contact management, and spreadsheet synchronization.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
              {isVerifiedFirebaseAdmin ? "Firestore Stream Connected" : "Server Session Mode"}
            </span>

            <button
              onClick={handleAdminLogout}
              className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-white/[0.02] hover:bg-rose-50 dark:hover:bg-white/[0.07] border border-slate-200 dark:border-white/5 text-xs text-rose-600 dark:text-rose-400 font-semibold transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock Console
            </button>
          </div>
        </div>

        {!isVerifiedFirebaseAdmin && (
          <div className="mb-6 p-4 rounded-2xl border border-amber-200 dark:border-amber-500/20 bg-amber-50 dark:bg-amber-500/10 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>
              Sign in with the verified administrator account ({ADMIN_EMAIL}) to stream live Firestore activities and contacts; server-synced contact tickets and spreadsheet configuration remain available.
            </span>
          </div>
        )}

        {adminFirestoreError && (
          <div className="mb-6 p-4 rounded-2xl border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 text-xs text-rose-700 dark:text-rose-400 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{adminFirestoreError}</span>
          </div>
        )}

        {/* Outer Dashboard Tabs */}
        <div className="flex border-b border-slate-200 dark:border-white/5 gap-1 overflow-x-auto pb-px mb-8">
          {[
            { id: "overview", label: "Enterprise Overview", count: "8 KPIs" },
            { id: "users", label: "User Management", count: `${adminUsers.length} accounts` },
            { id: "live", label: "Live Telemetry Feed", count: "Active" },
            { id: "excel", label: "Contact Submissions", count: `${contacts.length} inquiries` },
            { id: "charts", label: "Interactive Analytics", count: "Multi-Charts" },
            { id: "activities", label: "User Audit Logs", count: `${filteredActivities.length} logs` }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-5 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === tab.id
                  ? "border-indigo-600 dark:border-indigo-500 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/5"
                  : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {tab.label}
              <span className="px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/5 text-[9px] text-slate-600 dark:text-slate-500 font-mono">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* VIEW 1: ENTERPRISE OVERVIEW MODULE */}
        {activeTab === "overview" && (
          <div className="space-y-8 animate-fade-in">
            {/* KPI Cards Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Total Users */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl group-hover:scale-125 transition-transform" />
                <div className="flex items-center justify-between mb-3 relative z-10">
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider">Total Users</span>
                  <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-display font-black text-2xl text-slate-900 dark:text-white font-mono">{systemStats.totalUsers}</h3>
                <div className="flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400 mt-1.5 font-mono">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Unique candidates logged</span>
                </div>
              </div>

              {/* Active Users */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-2xl group-hover:scale-125 transition-transform" />
                <div className="flex items-center justify-between mb-3 relative z-10">
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider">Active Users (24h)</span>
                  <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 flex items-center justify-center text-purple-600 dark:text-purple-400">
                    <Activity className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-display font-black text-2xl text-slate-900 dark:text-white font-mono">{systemStats.activeUsers}</h3>
                <div className="flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400 mt-1.5 font-mono">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Last 24 hours</span>
                </div>
              </div>

              {/* New Users Today */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl group-hover:scale-125 transition-transform" />
                <div className="flex items-center justify-between mb-3 relative z-10">
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider">New Users Today</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <UserCheck className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-display font-black text-2xl text-slate-900 dark:text-white font-mono">{systemStats.newUsersToday}</h3>
                <div className="flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400 mt-1.5 font-mono">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Verified signups</span>
                </div>
              </div>

              {/* Total AI Chats */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-pink-500/5 rounded-full blur-2xl group-hover:scale-125 transition-transform" />
                <div className="flex items-center justify-between mb-3 relative z-10">
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider">Total AI Chats</span>
                  <div className="w-8 h-8 rounded-xl bg-pink-50 dark:bg-pink-500/10 border border-pink-200 dark:border-pink-500/20 flex items-center justify-center text-pink-600 dark:text-pink-400">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-display font-black text-2xl text-slate-900 dark:text-white font-mono">{systemStats.totalChats}</h3>
                <div className="flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400 mt-1.5 font-mono">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Live mentoring turns</span>
                </div>
              </div>

              {/* Resume Analyses */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl group-hover:scale-125 transition-transform" />
                <div className="flex items-center justify-between mb-3 relative z-10">
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider">Resume Analyses</span>
                  <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
                    <FileText className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-display font-black text-2xl text-slate-900 dark:text-white font-mono">{systemStats.resumesAnalyzed}</h3>
                <div className="flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400 mt-1.5 font-mono">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>ATS audits recorded</span>
                </div>
              </div>

              {/* Interview Sessions */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl group-hover:scale-125 transition-transform" />
                <div className="flex items-center justify-between mb-3 relative z-10">
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider">Interview Prep Sessions</span>
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                    <BarChart2 className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-display font-black text-2xl text-slate-900 dark:text-white font-mono">{systemStats.interviewSessions}</h3>
                <div className="flex items-center gap-1 text-[10px] text-indigo-600 dark:text-indigo-400 mt-1.5 font-mono">
                  <Compass className="w-3.5 h-3.5" />
                  <span>Simulated interviews</span>
                </div>
              </div>

              {/* Career Roadmaps Generated */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-teal-500/5 rounded-full blur-2xl group-hover:scale-125 transition-transform" />
                <div className="flex items-center justify-between mb-3 relative z-10">
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider">Roadmaps Built</span>
                  <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/20 flex items-center justify-center text-teal-600 dark:text-teal-400">
                    <Map className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-display font-black text-2xl text-slate-900 dark:text-white font-mono">{systemStats.roadmapsGenerated}</h3>
                <div className="flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400 mt-1.5 font-mono">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Career blueprints</span>
                </div>
              </div>

              {/* Contact Form Submissions */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/5 rounded-full blur-2xl group-hover:scale-125 transition-transform" />
                <div className="flex items-center justify-between mb-3 relative z-10">
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider">Contact Tickets</span>
                  <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400">
                    <Mail className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-display font-black text-2xl text-slate-900 dark:text-white font-mono">{systemStats.contactSubmissions || tickets.length}</h3>
                <div className="flex items-center gap-1 text-[10px] text-amber-700 dark:text-amber-400 mt-1.5 font-mono">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{contacts.filter(c => c.status === "Resolved" || c.status === "Answered").length} resolved</span>
                </div>
              </div>

            </div>

            {/* Quick action grid & summary stats */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Analytics Summary Panel */}
              <div className="glass-panel p-6 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 lg:col-span-2 space-y-4">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">System Core Activity Summary</h3>
                <p className="text-slate-600 dark:text-slate-400 text-xs">
                  Real-time operational metrics computed directly from live Firestore activity streams and inquiries.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/[0.01] flex justify-between items-center">
                    <div>
                      <span className="text-[10px] font-mono text-slate-500 uppercase font-bold tracking-wider block">Logged Success Rate</span>
                      <strong className="text-xl font-mono text-slate-900 dark:text-white mt-1 block">{systemStats.successRate}</strong>
                    </div>
                    <span className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-2 py-0.5 rounded font-mono font-bold">Live</span>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/[0.01] flex justify-between items-center">
                    <div>
                      <span className="text-[10px] font-mono text-slate-500 uppercase font-bold tracking-wider block">Total Logged Events</span>
                      <strong className="text-xl font-mono text-slate-900 dark:text-white mt-1 block">{activities.length}</strong>
                    </div>
                    <span className="text-xs text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 px-2 py-0.5 rounded font-mono font-bold">Firestore</span>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/[0.01] flex justify-between items-center">
                    <div>
                      <span className="text-[10px] font-mono text-slate-500 uppercase font-bold tracking-wider block">Active Users (Last 5m)</span>
                      <strong className="text-xl font-mono text-emerald-600 dark:text-emerald-400 mt-1 block flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                        {systemStats.usersOnlineNow}
                      </strong>
                    </div>
                    <span className="text-xs text-slate-500 font-mono">Active Now</span>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/[0.01] flex justify-between items-center">
                    <div>
                      <span className="text-[10px] font-mono text-slate-500 uppercase font-bold tracking-wider block">Events Today (24h)</span>
                      <strong className="text-xl font-mono text-slate-900 dark:text-white mt-1 block">{systemStats.trafficToday} actions</strong>
                    </div>
                    <span className="text-xs text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 px-2 py-0.5 rounded font-mono font-bold">24h</span>
                  </div>
                </div>
              </div>

              {/* Fast CSV/Excel/PDF Exporter Card */}
              <div className="glass-panel p-6 rounded-2xl border border-slate-200 dark:border-white/5 bg-gradient-to-tr from-slate-50 to-white dark:from-[#060b18]/80 dark:to-[#030712] relative overflow-hidden flex flex-col justify-between">
                <div className="absolute top-0 right-0 w-40 h-40 bg-indigo-500/5 rounded-full blur-2xl" />
                <div className="relative z-10">
                  <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 uppercase font-black tracking-widest block mb-1">
                    System Exporters
                  </span>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    Audit Data Exporter
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-xs mt-2 leading-relaxed">
                    Compile and export system execution logs, active user indexes, and tech diagnostic variables to local spreadsheets.
                  </p>
                </div>

                <div className="space-y-2.5 pt-6 relative z-10">
                  <button
                    onClick={exportToCSV}
                    className="w-full py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/5 hover:border-indigo-300 dark:hover:border-indigo-500/20 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Export Active Telemetry (CSV)
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">.csv</span>
                  </button>

                  <button
                    onClick={exportToExcel}
                    className="w-full py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/5 hover:border-indigo-300 dark:hover:border-indigo-500/20 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      Export Spreadsheet (Excel)
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">.xls</span>
                  </button>

                  <button
                    onClick={exportToPDF}
                    className="w-full py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/5 hover:border-indigo-300 dark:hover:border-indigo-500/20 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <Printer className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      Generate Print Report (PDF)
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">PDF</span>
                  </button>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* VIEW 1.5: USER MANAGEMENT MODULE */}
        {activeTab === "users" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-fade-in text-slate-900 dark:text-white">
            {/* Left section: User Accounts Directory list (7 cols) */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Directory Filter / Controller Panel */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/40 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                      <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                      Candidate Directory
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Search, audit, suspend, or manage credentials for all registered students.
                    </p>
                  </div>
                  
                  {/* Status counts pills */}
                  <div className="flex gap-2 text-[10px] font-mono">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/5 text-slate-700 dark:text-slate-300">
                      Total: <strong className="text-slate-900 dark:text-white">{adminUsers.length}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400">
                      Active: <strong>{adminUsers.filter(u => u.status === "Active").length}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400">
                      Suspended: <strong>{adminUsers.filter(u => u.status === "Suspended").length}</strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-200 dark:border-white/5 pt-4">
                  {/* Search Query Input */}
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1.5">
                      Search Name / Email / Role
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-3 flex items-center text-slate-500 pointer-events-none">
                        <Search className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="text"
                        placeholder="Search name, email, or role..."
                        value={usersSearchQuery}
                        onChange={(e) => setUsersSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2 rounded-xl glass-input text-xs focus:border-indigo-500/50"
                      />
                    </div>
                  </div>

                  {/* Status selection */}
                  <div>
                    <label className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1.5">
                      Status Filter
                    </label>
                    <select
                      value={usersStatusFilter}
                      onChange={(e) => setUsersStatusFilter(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl glass-input text-xs cursor-pointer bg-white dark:bg-slate-900"
                    >
                      <option value="All">All Accounts</option>
                      <option value="Active">Active Only</option>
                      <option value="Suspended">Suspended Only</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Status feedback banners */}
              {userActionSuccess && (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-400 flex items-start gap-3 animate-fade-in">
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <span className="font-semibold block">Operation Success</span>
                    <span className="text-slate-700 dark:text-slate-300 font-mono text-[11px] mt-0.5 block">{userActionSuccess}</span>
                  </div>
                </div>
              )}
              {userActionError && (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-xs text-rose-700 dark:text-rose-400 flex items-start gap-3 animate-fade-in">
                  <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div>
                    <span className="font-semibold block">Operation Failed</span>
                    <span className="text-slate-700 dark:text-slate-300 font-mono text-[11px] mt-0.5 block">{userActionError}</span>
                  </div>
                </div>
              )}

              {/* User list grid */}
              <div className="space-y-3 max-h-[700px] overflow-y-auto pr-2 custom-scrollbar">
                {filteredUsers.length > 0 ? (
                  filteredUsers.map((u) => {
                    const isSelected = selectedUser?.email.toLowerCase() === u.email.toLowerCase();
                    const initials = u.name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
                    
                    return (
                      <div
                        key={u.id}
                        onClick={() => setSelectedUser(u)}
                        className={`p-4 rounded-2xl border text-left cursor-pointer transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                          isSelected 
                            ? "bg-indigo-50 dark:bg-indigo-500/10 border-indigo-400 dark:border-indigo-500/40 shadow-lg shadow-indigo-500/5" 
                            : u.status === "Suspended"
                              ? "bg-rose-50 dark:bg-rose-950/5 border-rose-200 dark:border-white/5 hover:border-rose-300 dark:hover:border-rose-500/20"
                              : "bg-white dark:bg-slate-900/30 hover:bg-slate-50 dark:hover:bg-slate-900/50 border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10"
                        }`}
                      >
                        {/* Left side: Avatar + Info */}
                        <div className="flex items-center gap-3.5">
                          {/* Avatar Circle */}
                          <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border relative ${
                            u.isReal 
                              ? "bg-gradient-to-tr from-purple-600 to-indigo-600 border-indigo-400/40 text-white shadow-md shadow-indigo-500/10"
                              : u.status === "Suspended"
                                ? "bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400"
                                : "bg-slate-100 dark:bg-white/[0.03] border-slate-200 dark:border-white/5 text-slate-700 dark:text-slate-300"
                          }`}>
                            {initials}
                            {u.isReal && (
                              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-white dark:border-slate-950 animate-pulse" title="Real candidate active" />
                            )}
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-display font-semibold text-xs text-slate-900 dark:text-white">{u.name}</h4>
                              {u.isReal && (
                                <span className="px-1.5 py-0.2 rounded text-[8px] font-mono font-bold bg-indigo-50 dark:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 uppercase tracking-wide">
                                  Live candidate
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500 font-mono mt-0.5 leading-none">{u.email}</p>
                            <p className="text-[10px] text-slate-600 dark:text-slate-400 mt-1.5 font-medium flex items-center gap-1">
                              <Compass className="w-3.5 h-3.5 text-slate-500" />
                              {u.role}
                            </p>
                          </div>
                        </div>

                        {/* Mid-Right side: Key metrics preview */}
                        <div className="flex flex-wrap md:flex-nowrap items-center gap-3 md:gap-4 font-mono text-[10px] text-slate-600 dark:text-slate-400">
                          
                          {/* ATS Score and Progress Bar */}
                          <div className="flex flex-col gap-1 w-24">
                            <div className="flex justify-between text-[9px]">
                              <span>Resume ATS</span>
                              <strong className={u.resumeScore >= 85 ? "text-emerald-600 dark:text-emerald-400" : u.resumeScore >= 70 ? "text-amber-600 dark:text-amber-400" : "text-slate-600 dark:text-slate-400"}>
                                {u.resumeScore}%
                              </strong>
                            </div>
                            <div className="w-full bg-slate-200 dark:bg-white/5 rounded-full h-1 overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${
                                  u.resumeScore >= 85 ? "bg-emerald-500" : u.resumeScore >= 70 ? "bg-amber-500" : "bg-indigo-500"
                                }`} 
                                style={{ width: `${u.resumeScore}%` }} 
                              />
                            </div>
                          </div>

                          {/* Stats tallies */}
                          <div className="flex items-center gap-3 border-l border-slate-200 dark:border-white/5 pl-3 md:pl-4">
                            <div className="text-center" title="Chats count">
                              <div className="font-bold text-slate-800 dark:text-slate-200">{u.totalChats}</div>
                              <div className="text-[8px] text-slate-500 uppercase">Chats</div>
                            </div>
                            <div className="text-center" title="Interviews completed">
                              <div className="font-bold text-slate-800 dark:text-slate-200">{u.totalInterviews}</div>
                              <div className="text-[8px] text-slate-500 uppercase">Intvs</div>
                            </div>
                          </div>

                          {/* Status and chevron */}
                          <div className="flex items-center gap-2.5 border-l border-slate-200 dark:border-white/5 pl-3 md:pl-4">
                            <span className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase ${
                              u.status === "Active" 
                                ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20" 
                                : "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20"
                            }`}>
                              {u.status}
                            </span>
                            <ChevronRight className={`w-4 h-4 transition-transform ${isSelected ? "text-indigo-600 dark:text-indigo-400 translate-x-0.5" : "text-slate-400 dark:text-slate-600"}`} />
                          </div>

                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-12 text-center text-slate-500 font-mono rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/10">
                    No student directory records match search variables.
                  </div>
                )}
              </div>
            </div>

            {/* Right section: Selected User Profile Inspector (5 cols) */}
            <div className="lg:col-span-5">
              {selectedUser ? (
                <div className="glass-panel rounded-2xl border border-indigo-200 dark:border-indigo-500/20 bg-white dark:bg-slate-950/40 overflow-hidden space-y-6 animate-fade-in relative">
                  
                  {/* Decorative glowing backplate */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />
                  
                  {/* Inspector Header */}
                  <div className="p-6 bg-slate-50 dark:bg-white/[0.01] border-b border-slate-200 dark:border-white/5 flex flex-col items-center text-center relative z-10">
                    
                    {/* Big Avatar */}
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center font-bold text-lg mb-4 border shadow-xl relative ${
                      selectedUser.isReal 
                        ? "bg-gradient-to-tr from-purple-600 to-indigo-600 border-indigo-400/40 text-white"
                        : selectedUser.status === "Suspended"
                          ? "bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400"
                          : "bg-slate-100 dark:bg-white/[0.03] border-slate-200 dark:border-white/5 text-slate-800 dark:text-slate-200"
                    }`}>
                      {selectedUser.name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()}
                      {selectedUser.status === "Suspended" && (
                        <div className="absolute -bottom-1 -right-1 p-1 rounded-full bg-rose-500 border border-white dark:border-slate-950 text-white">
                          <Ban className="w-3 h-3" />
                        </div>
                      )}
                    </div>

                    <h3 className="font-display font-black text-lg text-slate-900 dark:text-white leading-tight">
                      {selectedUser.name}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 font-medium mt-1 leading-none">{selectedUser.email}</p>
                    
                    {/* Sub title details */}
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-3 text-[10px] font-mono">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5 text-slate-700 dark:text-slate-300">
                        {selectedUser.role}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md flex items-center gap-1 ${
                        selectedUser.status === "Active" 
                          ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20" 
                          : "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20"
                      }`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${selectedUser.status === "Active" ? "bg-emerald-500 dark:bg-emerald-400" : "bg-rose-500 dark:bg-rose-400"}`} />
                        {selectedUser.status}
                      </span>
                    </div>

                    <div className="text-[10px] text-slate-500 font-mono mt-3.5 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-600" />
                      Joined platform: <strong>{selectedUser.joinDate}</strong>
                    </div>
                  </div>

                  {/* Inspector Actions Centre */}
                  <div className="px-6 space-y-4">
                    <h4 className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-black tracking-wider block">
                      Security & Administrative Control Centre
                    </h4>
                    
                    {selectedUser.status === "Suspended" && (
                      <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-[11px] text-rose-700 dark:text-rose-400 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>This user is currently suspended. Platform login verification triggers and API calls are restricted.</span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      {/* Active/Suspended Toggle */}
                      {selectedUser.status === "Active" ? (
                        <button
                          onClick={() => handleSuspendUser(selectedUser)}
                          className="py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 border border-amber-200 dark:border-amber-500/20 hover:border-amber-300 dark:hover:border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                          title="Temporarily restrict platform access"
                        >
                          <Ban className="w-4 h-4" />
                          Suspend Access
                        </button>
                      ) : (
                        <button
                          onClick={() => handleActivateUser(selectedUser)}
                          className="py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/20 hover:border-emerald-300 dark:hover:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                          title="Restore login and credentials privileges"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Activate Access
                        </button>
                      )}

                      {/* Reset Passcode */}
                      <button
                        onClick={() => handleResetPassword(selectedUser)}
                        disabled={isResettingPassword === selectedUser.id}
                        className="py-2 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                        title="Dispatches a secure password reset token"
                      >
                        {isResettingPassword === selectedUser.id ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
                            Dispatching...
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            Reset Password
                          </>
                        )}
                      </button>
                    </div>

                    {/* Purge / Delete User Button */}
                    <div className="pt-2 border-t border-slate-200 dark:border-white/5">
                      <div className="bg-rose-50 dark:bg-rose-500/[0.01] border border-rose-200 dark:border-rose-500/10 p-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-left">
                          <span className="text-[10px] font-bold text-rose-700 dark:text-rose-400 block">Remove Directory Record</span>
                          <span className="text-[9px] text-slate-500 block leading-tight">Hide this candidate profile from the directory view.</span>
                        </div>
                        {confirmPurgeEmail === selectedUser.email ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmPurgeEmail(null)}
                              className="py-1.5 px-2.5 rounded-lg bg-white dark:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 text-[10px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(selectedUser)}
                              className="py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Confirm Remove
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmPurgeEmail(selectedUser.email)}
                            className="py-1.5 px-3 rounded-lg bg-rose-100 dark:bg-rose-500/10 hover:bg-rose-600 dark:hover:bg-rose-500 text-rose-700 dark:text-rose-400 hover:text-white border border-rose-200 dark:border-rose-500/20 transition-all text-[10px] font-bold cursor-pointer shrink-0"
                          >
                            <UserX className="w-3.5 h-3.5 inline mr-1" />
                            Remove Profile
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Inspector Progress Hub */}
                  <div className="px-6 space-y-4">
                    <h4 className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-black tracking-wider block">
                      Candidate Platform Metrics & Progress
                    </h4>
                    
                    <div className="grid grid-cols-2 gap-3">
                      
                      {/* ATS Score card */}
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2 text-left">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase">ATS Audit Score</span>
                          <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        </div>
                        <div className="flex items-baseline gap-1">
                          <strong className={`font-display font-black text-xl font-mono ${
                            selectedUser.resumeScore >= 85 ? "text-emerald-600 dark:text-emerald-400" : selectedUser.resumeScore >= 70 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400"
                          }`}>
                            {selectedUser.resumeScore}%
                          </strong>
                          <span className="text-[9px] text-slate-500">score</span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-white/5 rounded-full h-1 overflow-hidden">
                          <div 
                            className={`h-full rounded-full ${
                              selectedUser.resumeScore >= 85 ? "bg-emerald-500" : selectedUser.resumeScore >= 70 ? "bg-amber-500" : "bg-indigo-500"
                            }`} 
                            style={{ width: `${selectedUser.resumeScore}%` }} 
                          />
                        </div>
                      </div>

                      {/* Roadmap progress card */}
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 space-y-2 text-left">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase">Roadmap Sync</span>
                          <Map className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        </div>
                        <div className="flex items-baseline gap-1">
                          <strong className="font-display font-black text-xl text-purple-600 dark:text-purple-400 font-mono">
                            {selectedUser.roadmapProgress}%
                          </strong>
                          <span className="text-[9px] text-slate-500">progress</span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-white/5 rounded-full h-1 overflow-hidden">
                          <div className="bg-purple-500 h-full rounded-full" style={{ width: `${selectedUser.roadmapProgress}%` }} />
                        </div>
                      </div>

                    </div>

                    {/* Chat and Interview count metrics row */}
                    <div className="grid grid-cols-2 gap-3 border-t border-slate-200 dark:border-white/5 pt-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-pink-50 dark:bg-pink-500/10 border border-pink-200 dark:border-pink-500/20 flex items-center justify-center text-pink-600 dark:text-pink-400">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <div className="text-left font-mono">
                          <div className="text-[10px] text-slate-500 uppercase leading-none">Mentoring Chats</div>
                          <strong className="text-xs text-slate-800 dark:text-slate-200 mt-1 block">{selectedUser.totalChats} sessions</strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                          <Activity className="w-4 h-4" />
                        </div>
                        <div className="text-left font-mono">
                          <div className="text-[10px] text-slate-500 uppercase leading-none">Mock Interviews</div>
                          <strong className="text-xs text-slate-800 dark:text-slate-200 mt-1 block">{selectedUser.totalInterviews} matches</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Inspector Specific Activity Log feed */}
                  <div className="px-6 pb-6 space-y-4">
                    <h4 className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-black tracking-wider block border-t border-slate-200 dark:border-white/5 pt-4 text-left">
                      Account Telemetry logs ({activities.filter(a => a.email.toLowerCase() === selectedUser.email.toLowerCase()).length})
                    </h4>
                    
                    <div className="space-y-3 max-h-[180px] overflow-y-auto pr-1 custom-scrollbar">
                      {activities.filter(a => a.email.toLowerCase() === selectedUser.email.toLowerCase()).length > 0 ? (
                        activities.filter(a => a.email.toLowerCase() === selectedUser.email.toLowerCase()).map((act) => {
                          return (
                            <div key={act.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/5 flex flex-col gap-1.5 text-left text-[11px]">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-800 dark:text-slate-300 flex items-center gap-1 font-mono">
                                  <Zap className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                  {act.activity}
                                </span>
                                <span className="text-[9px] font-mono text-slate-500">
                                  {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-600 dark:text-slate-400 font-mono leading-relaxed">{act.details}</p>
                              
                              <div className="flex items-center gap-2 text-[9px] font-mono text-slate-500 mt-0.5">
                                <span className={`px-1.5 py-0.1 border rounded uppercase text-[8px] font-bold ${
                                  act.status === "Success" ? "text-emerald-700 dark:text-emerald-400/90 border-emerald-200 dark:border-emerald-500/20 bg-emerald-50 dark:bg-emerald-500/5" : "text-rose-700 dark:text-rose-400/90 border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/5"
                                }`}>
                                  {act.status}
                                </span>
                                <span>•</span>
                                <span>{act.device} / {act.os}</span>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="py-6 text-center text-slate-500 text-[10px] font-mono bg-slate-50 dark:bg-white/[0.01] rounded-xl border border-slate-200 dark:border-white/5">
                          No database telemetry logs active for this user account.
                        </div>
                      )}
                    </div>
                  </div>

                </div>
              ) : (
                <div className="glass-panel p-10 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-slate-900/10 text-center h-[500px] flex flex-col items-center justify-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/5 border border-indigo-200 dark:border-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                    <Users className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-display font-semibold text-sm text-slate-800 dark:text-slate-300">Candidate Inspector</h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-xs leading-relaxed mx-auto">
                      Select any candidate from the directory panel to audit real-time progress history, reset credentials, or override permissions.
                    </p>
                  </div>
                </div>
              )}
            </div>

          </div>
        )}

        {/* VIEW 2: LIVE TELEMETRY FEED VIEW */}
        {activeTab === "live" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-fade-in">
            {/* Live stream event list (8 columns) */}
            <div className="lg:col-span-8 space-y-4">
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                    Live Activity Stream
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-xs mt-0.5">Displays user actions captured across the cluster in real time.</p>
                </div>
                <div className="text-xs font-mono text-slate-600 dark:text-slate-500 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/5 px-2.5 py-1 rounded">
                  Showing top {activities.length} entries
                </div>
              </div>

              {/* Event Cards */}
              <div className="space-y-3">
                {activities.length === 0 ? (
                  <div className="glass-panel p-10 rounded-xl border border-slate-200 dark:border-white/5 text-center text-xs text-slate-500 font-mono">
                    No activity events recorded yet. Events appear here as users interact with Nexora AI.
                  </div>
                ) : (
                  activities.map((act) => {
                    const statusConfig = {
                      Success: { bg: "bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400", icon: CheckCircle2 },
                      Pending: { bg: "bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-400", icon: Clock },
                      Failed: { bg: "bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400", icon: XCircle }
                    }[act.status] || { bg: "bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400", icon: Clock };

                    const IconComponent = statusConfig.icon;

                    return (
                      <div 
                        key={act.id} 
                        className="glass-panel p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-white dark:bg-slate-950/20 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors flex flex-col sm:flex-row items-start justify-between gap-4"
                      >
                        <div className="flex gap-3">
                          <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs uppercase shrink-0">
                            {act.name ? act.name.slice(0, 2) : "US"}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-slate-200 text-xs">{act.name}</span>
                              <span className="text-[10px] font-mono text-slate-500">({act.email})</span>
                            </div>
                            <div className="text-xs text-slate-900 dark:text-white font-semibold mt-1 font-mono flex items-center gap-1.5">
                              <Zap className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                              {act.activity}
                            </div>
                            <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed mt-2 p-2 rounded-lg bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/5 font-mono">
                              {act.details}
                            </p>
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-end justify-between sm:justify-start gap-2 shrink-0 w-full sm:w-auto border-t sm:border-none border-slate-200 dark:border-white/5 pt-2 sm:pt-0">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase flex items-center gap-1 ${statusConfig.bg}`}>
                            <IconComponent className="w-3 h-3" />
                            {act.status}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {new Date(act.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Quick Metadata statistics and device breakdowns (4 columns) */}
            <div className="lg:col-span-4 space-y-6">
              
              {/* Traffic source stats */}
              <div className="glass-panel p-6 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                <h4 className="font-display font-bold text-xs text-slate-900 dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                  <Laptop className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  Cluster Device Analytics
                </h4>

                <div className="space-y-4">
                  {(() => {
                    const totalDevices = devicePieData.reduce((acc, curr) => acc + curr.value, 0);
                    return devicePieData.map((device, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-700 dark:text-slate-300 font-semibold">{device.name}</span>
                          <span className="text-slate-600 dark:text-slate-400 font-mono font-bold">{device.value} sessions</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/5 overflow-hidden">
                          <div 
                            className="h-full rounded-full" 
                            style={{ 
                              width: `${totalDevices > 0 ? (device.value / totalDevices) * 100 : 0}%`,
                              backgroundColor: device.color
                            }} 
                          />
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>

              {/* Operating System and Network parameters */}
              <div className="glass-panel p-6 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                <h4 className="font-display font-bold text-xs text-slate-900 dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                  <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Terminal Browser Breakdown
                </h4>

                <div className="space-y-4">
                  {(() => {
                    const totalBrowsers = browserPieData.reduce((acc, curr) => acc + curr.value, 0);
                    return browserPieData.map((browser, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-700 dark:text-slate-300 font-semibold">{browser.name}</span>
                          <span className="text-slate-600 dark:text-slate-400 font-mono font-bold">
                            {totalBrowsers > 0 ? Math.round((browser.value / totalBrowsers) * 100) : 0}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/5 overflow-hidden">
                          <div 
                            className="h-full rounded-full" 
                            style={{ 
                              width: `${totalBrowsers > 0 ? (browser.value / totalBrowsers) * 100 : 0}%`,
                              backgroundColor: browser.color
                            }} 
                          />
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* VIEW 3: INTERACTIVE CHARTS VIEW */}
        {activeTab === "charts" && (
          <div className="space-y-8 animate-fade-in">
            {/* First Charts row: User growth Area Chart & DAU Line Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* User growth area */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-200">Registered Users Growth (Cumulative)</h3>
                    <p className="text-[10px] text-slate-500 font-mono">Dynamic Area interpolation</p>
                  </div>
                  <TrendingUp className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                </div>
                
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={growthData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                      <defs>
                        <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme === "dark" ? "#1e293b" : "#e2e8f0"} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                      <ChartTooltip content={<CustomTooltip />} />
                      <Area type="monotone" dataKey="users" name="Subscribers" stroke="#8B5CF6" strokeWidth={2} fillOpacity={1} fill="url(#colorUsers)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Daily Active Users Line Chart */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-200">Daily Active Users Trend (DAU)</h3>
                    <p className="text-[10px] text-slate-500 font-mono">Continuous line analysis</p>
                  </div>
                  <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dailyActiveUsersData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme === "dark" ? "#1e293b" : "#e2e8f0"} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                      <ChartTooltip content={<CustomTooltip />} />
                      <Line type="monotone" dataKey="active" name="Active Sessions" stroke="#10B981" strokeWidth={2.5} activeDot={{ r: 6 }} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

            </div>

            {/* Second row of charts: Tool usage metrics & Pie charts breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Tool utilization Bar chart */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 lg:col-span-2">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-200">Tool Utilization Count</h3>
                    <p className="text-[10px] text-slate-500 font-mono">Bar statistics of feature hits</p>
                  </div>
                  <BarChart2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={toolUsageData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme === "dark" ? "#1e293b" : "#e2e8f0"} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                      <ChartTooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" name="Audit Hits" radius={[4, 4, 0, 0]}>
                        {toolUsageData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Operating System Distribution donut chart */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 flex flex-col justify-between">
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-200 mb-2">Operating System Share</h3>
                  <p className="text-[10px] text-slate-500 font-mono mb-4">Logged browser user-agent OS share</p>
                </div>

                <div className="h-44 w-full flex items-center justify-center relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={osPieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={70}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {osPieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <ChartTooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Central Text indicators */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[10px] font-mono text-slate-500 uppercase">Total Logged</span>
                    <span className="text-base font-black text-slate-900 dark:text-white font-mono">{osPieData.reduce((a,c)=>a+c.value, 0)}</span>
                  </div>
                </div>

                {/* Donut Legend */}
                <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-4 border-t border-slate-200 dark:border-white/5 text-[10px]">
                  {osPieData.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="text-slate-600 dark:text-slate-400 font-semibold">{item.name}</span>
                      <span className="text-slate-500 font-mono">({item.value})</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Third row: Device Analytics Pie Chart */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Browser Breakdown Pie Chart */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 flex flex-col justify-between">
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-200 mb-2">Browser Distribution</h3>
                  <p className="text-[10px] text-slate-500 font-mono mb-4">Platform layout browser engine ratio</p>
                </div>

                <div className="h-48 w-full flex items-center justify-center relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={browserPieData}
                        cx="50%"
                        cy="50%"
                        outerRadius={75}
                        dataKey="value"
                        labelLine={false}
                      >
                        {browserPieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <ChartTooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-4 border-t border-slate-200 dark:border-white/5 text-[10px] justify-center">
                  {browserPieData.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="text-slate-600 dark:text-slate-400 font-semibold">{item.name}</span>
                      <span className="text-slate-500 font-mono">({item.value})</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Device distribution Pie Chart */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 flex flex-col justify-between">
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-200 mb-2">Device Form Factors</h3>
                  <p className="text-[10px] text-slate-500 font-mono mb-4">Responsive visual endpoints distribution</p>
                </div>

                <div className="h-48 w-full flex items-center justify-center relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={devicePieData}
                        cx="50%"
                        cy="50%"
                        outerRadius={75}
                        dataKey="value"
                        labelLine={false}
                      >
                        {devicePieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <ChartTooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-4 border-t border-slate-200 dark:border-white/5 text-[10px] justify-center">
                  {devicePieData.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="text-slate-600 dark:text-slate-400 font-semibold">{item.name}</span>
                      <span className="text-slate-500 font-mono">({item.value})</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* VIEW 4: USER AUDIT LOGS / ACTIVITIES VIEW WITH FILTERS */}
        {activeTab === "activities" && (
          <div className="space-y-6 animate-fade-in">
            {/* Filter controls panel */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/40 space-y-4">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <Filter className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  Logs Audit Filters
                </h3>
                <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                  Showing <strong className="text-slate-900 dark:text-white">{filteredActivities.length}</strong> of {activities.length} telemetry records
                </div>
              </div>

              {/* Inputs row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {/* Search query input */}
                <div>
                  <label className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1.5">
                    Search User / Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-3 flex items-center text-slate-500 pointer-events-none">
                      <Search className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. rajthakare0826"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl glass-input text-xs focus:border-indigo-500/50"
                    />
                  </div>
                </div>

                {/* Action logged filter */}
                <div>
                  <label className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1.5">
                    Activity Type
                  </label>
                  <select
                    value={activityFilter}
                    onChange={(e) => setActivityFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-input text-xs bg-white dark:bg-slate-900 cursor-pointer"
                  >
                    <option value="All">All Activities</option>
                    <option value="Resume">Resume Actions</option>
                    <option value="Interview">Interview Prep</option>
                    <option value="Roadmap">Career Roadmap</option>
                    <option value="Chat">AI Career Chat</option>
                    <option value="Contact">Contact Tickets</option>
                    <option value="Registered">Registered Account</option>
                  </select>
                </div>

                {/* Status execution filter */}
                <div>
                  <label className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1.5">
                    Execution Status
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-input text-xs bg-white dark:bg-slate-900 cursor-pointer"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Success">Success</option>
                    <option value="Pending">Pending</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>

                {/* Date stamp filter */}
                <div>
                  <label className="text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1.5">
                    Date Timestamp
                  </label>
                  <select
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-input text-xs bg-white dark:bg-slate-900 cursor-pointer"
                  >
                    <option value="All">All Time</option>
                    <option value="Today">Today (Last 24 hrs)</option>
                    <option value="Yesterday">Yesterday (24-48 hrs)</option>
                    <option value="Week">This Week (Last 7 days)</option>
                  </select>
                </div>
              </div>

              {/* Reset/Manual trigger row */}
              <div className="flex items-center justify-between border-t border-slate-200 dark:border-white/5 pt-4">
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setActivityFilter("All");
                    setStatusFilter("All");
                    setDateFilter("All");
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                >
                  Clear All Filters
                </button>

                <div className="flex gap-2">
                  <button
                    onClick={exportToCSV}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    CSV
                  </button>
                  <button
                    onClick={exportToExcel}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Excel
                  </button>
                </div>
              </div>
            </div>

            {/* Table layout of filtered entries */}
            <div className="glass-panel rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-white/[0.02] border-b border-slate-200 dark:border-white/5 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th className="p-4 font-semibold">User details</th>
                      <th className="p-4 font-semibold">Action Logged</th>
                      <th className="p-4 font-semibold">Execution Status</th>
                      <th className="p-4 font-semibold">Specs (Agent)</th>
                      <th className="p-4 font-semibold">Timestamp</th>
                      <th className="p-4 font-semibold">Telemetry Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/5">
                    {filteredActivities.length > 0 ? (
                      filteredActivities.map((act) => {
                        const statusColor = {
                          Success: "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20",
                          Pending: "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20",
                          Failed: "text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20"
                        }[act.status];

                        return (
                          <tr key={act.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.01] transition-colors">
                            <td className="p-4">
                              <div className="font-bold text-slate-900 dark:text-slate-200">{act.name}</div>
                              <div className="text-[10px] text-slate-500 font-mono mt-0.5">{act.email}</div>
                            </td>
                            <td className="p-4 font-semibold font-mono text-slate-800 dark:text-slate-300 flex items-center gap-1.5 mt-1.5">
                              <Zap className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                              {act.activity}
                            </td>
                            <td className="p-4">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border ${statusColor}`}>
                                {act.status}
                              </span>
                            </td>
                            <td className="p-4">
                              <div className="text-[10px] text-slate-700 dark:text-slate-300 font-semibold">{act.device}</div>
                              <div className="text-[9px] text-slate-500 font-mono mt-0.5">{act.browser} / {act.os}</div>
                            </td>
                            <td className="p-4 font-mono text-[10px] text-slate-500">
                              {new Date(act.timestamp).toLocaleString()}
                            </td>
                            <td className="p-4 max-w-xs truncate text-slate-600 dark:text-slate-400 font-mono" title={act.details}>
                              {act.details}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-500 font-mono">
                          No telemetry database records match your active filtering variables.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 5: SPREADSHEET SYNCHRONIZATION CENTER */}
        {activeTab === "excel" && (
          <div className="space-y-8 animate-fade-in text-left">
            
            {/* Operation Banner notifications */}
            {excelActionSuccess && (
              <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-500/20 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-mono flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{excelActionSuccess}</span>
              </div>
            )}
            {excelActionError && (
              <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 text-xs font-mono flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{excelActionError}</span>
              </div>
            )}

            {googleActionSuccess && (
              <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-500/20 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-mono flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{googleActionSuccess}</span>
              </div>
            )}
            {googleActionError && (
              <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 text-xs font-mono flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{googleActionError}</span>
              </div>
            )}

            {/* Sub-tabs for Microsoft Excel and Google Sheets */}
            <div className="flex border-b border-slate-200 dark:border-white/5 pb-1 gap-6">
              <button
                onClick={() => setIntegrationType("microsoft")}
                className={`pb-3 text-sm font-bold transition-all relative flex items-center gap-2 cursor-pointer ${
                  integrationType === "microsoft"
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <FileSpreadsheet className={`w-4 h-4 ${integrationType === "microsoft" ? "text-indigo-600 dark:text-indigo-400" : "text-slate-500 dark:text-slate-400"}`} />
                Microsoft Excel Sync
                {integrationType === "microsoft" && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 dark:bg-indigo-500" />
                )}
              </button>
              <button
                onClick={() => setIntegrationType("google")}
                className={`pb-3 text-sm font-bold transition-all relative flex items-center gap-2 cursor-pointer ${
                  integrationType === "google"
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <Database className={`w-4 h-4 ${integrationType === "google" ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}`} />
                Google Sheets Sync
                {integrationType === "google" && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 dark:bg-indigo-500" />
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
              
              {/* LEFT SIDE: CONFIGURATION & CREDENTIALS HUB */}
              <div className="xl:col-span-5 space-y-6">
                
                {integrationType === "microsoft" ? (
                  <>
                    {/* Integration Health & Connection Card */}
                    <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 relative overflow-hidden">
                      <h3 className="font-display font-black text-slate-900 dark:text-white text-base mb-4 flex items-center gap-2">
                        <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        Microsoft Excel Status
                      </h3>

                      {msConfig.connected ? (
                        <div className="space-y-4">
                          <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-500/10 bg-emerald-50 dark:bg-emerald-500/5 flex items-start gap-3">
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400 mt-1.5 shrink-0" />
                            <div>
                              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">ACTIVE: OneDrive Synced</div>
                              <div className="text-[10px] text-slate-600 dark:text-slate-400 font-mono mt-1 leading-relaxed">
                                Connected as: <strong className="text-slate-900 dark:text-white">{msConfig.connectedName || "Microsoft User"}</strong> 
                                <br />({msConfig.connectedEmail})
                              </div>
                            </div>
                          </div>

                          <div className="text-[10px] font-mono text-slate-600 dark:text-slate-400 leading-relaxed bg-slate-50 dark:bg-white/[0.01] p-3 rounded-lg border border-slate-200 dark:border-white/5">
                            💡 Submissions are appended as new rows inside your OneDrive folder at:
                            <div className="text-slate-900 dark:text-white font-bold mt-1 shrink-0 select-all font-sans bg-slate-200/70 dark:bg-black/30 px-2 py-1 rounded">
                              {msConfig.excelFilePath}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 items-center">
                            <button
                              onClick={handleBulkSync}
                              disabled={isSyncingAll}
                              className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              {isSyncingAll ? (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  Uploading logs...
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  Bulk Sync Offline Logs
                                </>
                              )}
                            </button>
                            {confirmDisconnectMs ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDisconnectMs(false)}
                                  className="py-2 px-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 text-[11px] font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={handleDisconnectMs}
                                  className="py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Confirm
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDisconnectMs(true)}
                                className="py-2 px-3 rounded-xl border border-rose-200 dark:border-rose-500/20 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-rose-700 dark:text-rose-400 text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                Disconnect
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-500/10 bg-rose-50 dark:bg-rose-500/5 flex items-start gap-3">
                            <div className="w-2.5 h-2.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                            <div>
                              <div className="text-xs font-bold text-rose-700 dark:text-rose-400">DISCONNECTED: Sync Suspended</div>
                              <div className="text-[10px] text-slate-600 dark:text-slate-400 font-mono mt-1 leading-relaxed">
                                Form inquiries will be saved to Firestore. Register your Azure Active Directory credentials below to authorize OneDrive Excel writing.
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={handleConnectMs}
                            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold transition-all shadow-lg shadow-emerald-500/10 flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <FileSpreadsheet className="w-4 h-4" />
                            Authorize OneDrive Connection
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Azure AD Application Settings Form */}
                    <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                      <h3 className="font-display font-black text-slate-900 dark:text-white text-base mb-2 flex items-center gap-2">
                        <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        Azure AD Configuration
                      </h3>
                      <p className="text-slate-600 dark:text-slate-400 text-[10px] leading-relaxed mb-4">
                        Before connecting your Microsoft account, configure your custom enterprise application registration in the Microsoft Entra Portal.
                      </p>

                      <form 
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSaveMsConfig(e);
                        }} 
                        className="space-y-4 text-left"
                      >
                        <div>
                          <label className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1">
                            Application (Client) ID
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. d2f689f2-bf1c-4b35-86ef-d75a896324a1"
                            value={msConfig.clientId}
                            onChange={(e) => setMsConfig(prev => ({ ...prev, clientId: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl glass-input text-xs"
                          />
                        </div>

                        <div>
                          <label className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1">
                            Client Secret
                          </label>
                          <input
                            type="password"
                            required
                            placeholder="••••••••••••••••"
                            value={msConfig.clientSecret}
                            onChange={(e) => setMsConfig(prev => ({ ...prev, clientSecret: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl glass-input text-xs"
                          />
                        </div>

                        <div>
                          <label className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1">
                            Redirect URI (Authorized Callback)
                          </label>
                          <input
                            type="text"
                            disabled
                            value={msConfig.redirectUri || `${window.location.origin}/api/microsoft/callback`}
                            className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.01] border border-slate-200 dark:border-white/5 text-xs text-slate-500 font-mono cursor-not-allowed select-all"
                          />
                          <span className="text-[8px] text-slate-500 font-mono mt-1 block">
                            Add this exact Callback URI in Azure Active Directory redirect parameters.
                          </span>
                        </div>

                        <div>
                          <label className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1">
                            Target Excel File Location
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="/CareerPilot_Inquiries.xlsx"
                            value={msConfig.excelFilePath}
                            onChange={(e) => setMsConfig(prev => ({ ...prev, excelFilePath: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl glass-input text-xs"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={savingMsConfig}
                          className="w-full py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-lg cursor-pointer flex items-center justify-center gap-1"
                        >
                          {savingMsConfig ? "Saving credentials..." : "Save Application Credentials"}
                        </button>
                      </form>
                    </div>

                    {/* Step by step help guide */}
                    <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/20 text-[10px] text-slate-600 dark:text-slate-400 space-y-3 text-left">
                      <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wide flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        Azure AD Integration Steps
                      </h4>
                      <ol className="list-decimal list-inside space-y-2 leading-relaxed">
                        <li>Go to the <a href="https://portal.azure.com" target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 hover:underline">Azure Portal / Entra Admin Center</a>.</li>
                        <li>Navigate to <strong className="text-slate-900 dark:text-white">App Registrations</strong> and register a new web app.</li>
                        <li>Under <strong className="text-slate-900 dark:text-white">Web Authentication redirects</strong>, configure your Redirect URI with our Redirect Callback.</li>
                        <li>Generate a new secret under <strong className="text-slate-900 dark:text-white">Certificates & Secrets</strong>.</li>
                        <li>Enable API Permissions for Microsoft Graph: <strong className="text-slate-900 dark:text-white">Files.ReadWrite</strong> and <strong className="text-slate-900 dark:text-white">offline_access</strong>.</li>
                        <li>Copy Application (Client) ID and Secret values into the panel above, click Save, and click Authorize.</li>
                      </ol>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Google Sheets Integration Status */}
                    <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30 relative overflow-hidden">
                      <h3 className="font-display font-black text-slate-900 dark:text-white text-base mb-4 flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        Google Sheets Status
                      </h3>

                      {googleConfig.connected ? (
                        <div className="space-y-4">
                          <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-500/10 bg-emerald-50 dark:bg-emerald-500/5 flex items-start gap-3">
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400 mt-1.5 shrink-0" />
                            <div>
                              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">ACTIVE: Google Drive Synced</div>
                              <div className="text-[10px] text-slate-600 dark:text-slate-400 font-mono mt-1 leading-relaxed">
                                Connected as: <strong className="text-slate-900 dark:text-white">{googleConfig.connectedName || "Google User"}</strong> 
                                <br />({googleConfig.connectedEmail})
                              </div>
                            </div>
                          </div>

                          <div className="text-[10px] font-mono text-slate-600 dark:text-slate-400 leading-relaxed bg-slate-50 dark:bg-white/[0.01] p-3 rounded-lg border border-slate-200 dark:border-white/5">
                            💡 Submissions are synced to your Google Drive spreadsheet:
                            <div className="text-slate-900 dark:text-white font-bold mt-1 shrink-0 select-all font-sans bg-slate-200/70 dark:bg-black/30 px-2 py-1 rounded truncate">
                              ID: {googleConfig.spreadsheetId}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 items-center">
                            <button
                              onClick={handleBulkSyncGoogle}
                              disabled={isSyncingAllGoogle}
                              className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              {isSyncingAllGoogle ? (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  Uploading logs...
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  Bulk Sync Offline Logs
                                </>
                              )}
                            </button>
                            {confirmDisconnectGoogle ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDisconnectGoogle(false)}
                                  className="py-2 px-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 text-[11px] font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={handleDisconnectGoogle}
                                  className="py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Confirm
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDisconnectGoogle(true)}
                                className="py-2 px-3 rounded-xl border border-rose-200 dark:border-rose-500/20 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-rose-700 dark:text-rose-400 text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                Disconnect
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-500/10 bg-rose-50 dark:bg-rose-500/5 flex items-start gap-3">
                            <div className="w-2.5 h-2.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                            <div>
                              <div className="text-xs font-bold text-rose-700 dark:text-rose-400">DISCONNECTED: Sync Suspended</div>
                              <div className="text-[10px] text-slate-600 dark:text-slate-400 font-mono mt-1 leading-relaxed">
                                Form inquiries will be saved to Firestore. Register your Google Client Credentials below to authorize Google Drive & Sheets writing.
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={handleConnectGoogle}
                            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold transition-all shadow-lg shadow-emerald-500/10 flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <FileSpreadsheet className="w-4 h-4" />
                            Authorize Google Connection
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Google Application Settings Form */}
                    <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                      <h3 className="font-display font-black text-slate-900 dark:text-white text-base mb-2 flex items-center gap-2">
                        <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        Google Configuration
                      </h3>
                      <p className="text-slate-600 dark:text-slate-400 text-[10px] leading-relaxed mb-4">
                        Before connecting your Google account, configure your web client ID & secret in the Google Cloud Console.
                      </p>

                      <form 
                        onSubmit={handleSaveGoogleConfig} 
                        className="space-y-4 text-left"
                      >
                        <div>
                          <label className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1">
                            Google Client ID
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. 123456-abcdef.apps.googleusercontent.com"
                            value={googleConfig.clientId}
                            onChange={(e) => setGoogleConfig(prev => ({ ...prev, clientId: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl glass-input text-xs"
                          />
                        </div>

                        <div>
                          <label className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1">
                            Google Client Secret
                          </label>
                          <input
                            type="password"
                            required
                            placeholder="••••••••••••••••"
                            value={googleConfig.clientSecret}
                            onChange={(e) => setGoogleConfig(prev => ({ ...prev, clientSecret: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl glass-input text-xs"
                          />
                        </div>

                        <div>
                          <label className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1">
                            Redirect URI (Authorized Callback)
                          </label>
                          <input
                            type="text"
                            disabled
                            value={googleConfig.redirectUri || `${window.location.origin}/api/google/callback`}
                            className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.01] border border-slate-200 dark:border-white/5 text-xs text-slate-500 font-mono cursor-not-allowed select-all"
                          />
                          <span className="text-[8px] text-slate-500 font-mono mt-1 block">
                            Add this exact Callback URL as an "Authorized redirect URI" in your Google Cloud OAuth Client credentials.
                          </span>
                        </div>

                        <div>
                          <label className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold block mb-1">
                            Target Spreadsheet Name
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="CareerPilot_Inquiries"
                            value={googleConfig.spreadsheetName}
                            onChange={(e) => setGoogleConfig(prev => ({ ...prev, spreadsheetName: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl glass-input text-xs"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={savingGoogleConfig}
                          className="w-full py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-lg cursor-pointer flex items-center justify-center gap-1"
                        >
                          {savingGoogleConfig ? "Saving credentials..." : "Save Application Credentials"}
                        </button>
                      </form>
                    </div>

                    {/* Google help guide */}
                    <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/20 text-[10px] text-slate-600 dark:text-slate-400 space-y-3 text-left">
                      <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wide flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Google Sheets Integration Steps
                      </h4>
                      <ol className="list-decimal list-inside space-y-2 leading-relaxed">
                        <li>Go to the <a href="https://console.cloud.google.com" target="_blank" rel="noopener noreferrer" className="text-emerald-600 dark:text-emerald-400 hover:underline">Google Cloud Console</a>.</li>
                        <li>Create or select a project, then search and enable the <strong className="text-slate-900 dark:text-white">Google Sheets API</strong> and <strong className="text-slate-900 dark:text-white">Google Drive API</strong>.</li>
                        <li>Configure the <strong className="text-slate-900 dark:text-white">OAuth consent screen</strong> as External, adding scopes: <code>https://www.googleapis.com/auth/spreadsheets</code> and <code>https://www.googleapis.com/auth/drive.file</code>.</li>
                        <li>Navigate to <strong className="text-slate-900 dark:text-white">Credentials</strong> &gt; <strong className="text-slate-900 dark:text-white">Create Credentials</strong> &gt; <strong className="text-slate-900 dark:text-white">OAuth client ID</strong> (Web Application).</li>
                        <li>Add our Redirect Callback as an <strong className="text-slate-900 dark:text-white">Authorized redirect URI</strong>.</li>
                        <li>Copy Client ID and Secret, paste them above, click Save, and click Authorize.</li>
                      </ol>
                    </div>
                  </>
                )}

              </div>

              {/* RIGHT SIDE: LIVE WORKSHEET VIEW */}
              <div className="xl:col-span-7 space-y-6">
                
                {/* Real-time Contact Metrics Row */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {/* Total Contacts */}
                  <div className="glass-panel p-3.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                    <div className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider mb-1">Total Contacts</div>
                    <div className="text-xl font-black text-slate-900 dark:text-white font-mono">{contacts.length}</div>
                  </div>

                  {/* Today's Contacts */}
                  <div className="glass-panel p-3.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                    <div className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider mb-1">Today's Contacts</div>
                    <div className="text-xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
                      {contacts.filter(c => {
                        const d = new Date(c.createdAt);
                        const today = new Date();
                        return d.getDate() === today.getDate() &&
                               d.getMonth() === today.getMonth() &&
                               d.getFullYear() === today.getFullYear();
                      }).length}
                    </div>
                  </div>

                  {/* Pending Contacts */}
                  <div className="glass-panel p-3.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                    <div className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider mb-1">Pending</div>
                    <div className="text-xl font-black text-amber-600 dark:text-amber-400 font-mono">
                      {contacts.filter(c => c.status === "New" || c.status === "In Progress").length}
                    </div>
                  </div>

                  {/* Resolved Contacts */}
                  <div className="glass-panel p-3.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                    <div className="text-[9px] font-mono text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider mb-1">Resolved</div>
                    <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                      {contacts.filter(c => c.status === "Resolved" || c.status === "Answered").length}
                    </div>
                  </div>
                </div>

                {/* Firestore Contacts Card */}
                <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-white dark:bg-[#050a15]/30">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                    <div className="text-left">
                      <h3 className="font-display font-black text-slate-900 dark:text-white text-base flex items-center gap-2">
                        <Mail className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                        Contacts Database
                      </h3>
                      <p className="text-slate-600 dark:text-slate-400 text-xs mt-0.5 font-mono">
                        Source: Firestore "contacts" collection
                      </p>
                    </div>

                    {/* Search and filter controls */}
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <div className="relative flex-1 sm:flex-none">
                        <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search..."
                          value={contactSearch}
                          onChange={(e) => setContactSearch(e.target.value)}
                          className="w-full sm:w-40 pl-8 pr-3 py-1.5 rounded-xl glass-input text-xs font-mono"
                        />
                      </div>

                      <select
                        value={contactStatusFilter}
                        onChange={(e) => setContactStatusFilter(e.target.value)}
                        className="px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs text-slate-700 dark:text-slate-300 outline-none cursor-pointer font-mono"
                      >
                        <option value="All">All Statuses</option>
                        <option value="New">New</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Answered">Answered</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </div>
                  </div>

                  {/* Filtered contacts / server tickets list */}
                  {(() => {
                    const sourceRows = contacts.length > 0
                      ? contacts.map((c) => ({
                          id: c.id,
                          fullName: c.fullName || "",
                          email: c.email || "",
                          subject: c.subject || "General Inquiry",
                          message: c.message || "",
                          createdAt: c.createdAt,
                          status: c.status || "New",
                          source: "firestore" as const,
                          ticketIndex: -1
                        }))
                      : tickets.map((t) => ({
                          id: `srv-${t.index}`,
                          fullName: t.fullName || "",
                          email: t.email || "",
                          subject: "Inquiry",
                          message: t.message || "",
                          createdAt: t.dateTime ? new Date(t.dateTime) : new Date(),
                          status: t.status || "New",
                          source: "server" as const,
                          ticketIndex: t.index
                        }));

                    const filtered = sourceRows.filter(c => {
                      const searchLower = contactSearch.toLowerCase();
                      const matchesSearch = 
                        c.fullName.toLowerCase().includes(searchLower) ||
                        c.email.toLowerCase().includes(searchLower) ||
                        c.message.toLowerCase().includes(searchLower) ||
                        c.subject.toLowerCase().includes(searchLower);
                      
                      const matchesStatus = contactStatusFilter === "All" || c.status === contactStatusFilter;
                      return matchesSearch && matchesStatus;
                    });

                    if (loadingTickets && sourceRows.length === 0) {
                      return (
                        <div className="py-16 text-center text-xs text-slate-500 font-mono">
                          Loading contact submissions...
                        </div>
                      );
                    }

                    if (filtered.length === 0) {
                      return (
                        <div className="py-16 text-center">
                          <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/5 flex items-center justify-center text-slate-500 mx-auto mb-3">
                            <Mail className="w-5 h-5" />
                          </div>
                          <h4 className="font-bold text-slate-900 dark:text-white text-xs">No contact inquiries found</h4>
                          <p className="text-[10px] text-slate-500 max-w-xs mx-auto mt-1 leading-relaxed font-mono">
                            {contactSearch || contactStatusFilter !== "All" ? "No results match your active search or filters." : "No contact form inquiries exist yet."}
                          </p>
                        </div>
                      );
                    }

                    return (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-white/5 text-slate-500 dark:text-slate-400 font-mono uppercase text-[9px] tracking-wider">
                              <th className="pb-3 font-bold">Inquirer</th>
                              <th className="pb-3 font-bold">Message</th>
                              <th className="pb-3 font-bold">Submitted At</th>
                              <th className="pb-3 font-bold text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/5 font-mono">
                            {filtered.map((c) => {
                              const statusColorMap: any = {
                                "New": "text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-500/20 bg-blue-50 dark:bg-blue-500/5",
                                "In Progress": "text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/20 bg-amber-50 dark:bg-amber-500/5",
                                "Answered": "text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-500/20 bg-indigo-50 dark:bg-indigo-500/5",
                                "Resolved": "text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20 bg-emerald-50 dark:bg-emerald-500/5",
                              };
                              const currentStatusColor = statusColorMap[c.status] || "text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/[0.02]";

                              return (
                                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.01] transition-all">
                                  <td className="py-4 pr-3 align-top max-w-[150px]">
                                    <div className="font-bold text-slate-900 dark:text-white truncate">{c.fullName}</div>
                                    <div className="text-[10px] text-slate-500 truncate mt-0.5">{c.email}</div>
                                  </td>
                                  <td className="py-4 pr-3 align-top min-w-[200px] whitespace-normal break-words leading-relaxed text-slate-700 dark:text-slate-300 font-sans">
                                    <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-mono mb-1">{c.subject}</div>
                                    {c.message}
                                  </td>
                                  <td className="py-4 pr-3 align-top whitespace-nowrap text-[10px] text-slate-500">
                                    {new Date(c.createdAt).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit"
                                    })}
                                  </td>
                                  <td className="py-4 text-right align-top">
                                    <select
                                      value={c.status}
                                      onChange={(e) => {
                                        if (c.source === "firestore") {
                                          handleUpdateContactStatus(c.id, e.target.value);
                                        } else {
                                          handleUpdateTicketStatus(c.ticketIndex, c.status, e.target.value, { email: c.email, message: c.message });
                                        }
                                      }}
                                      className={`px-2 py-1 rounded text-[10px] font-mono font-bold border outline-none cursor-pointer ${currentStatusColor}`}
                                    >
                                      <option value="New" className="bg-white dark:bg-[#050a15] text-blue-700 dark:text-blue-400 font-bold">New</option>
                                      <option value="In Progress" className="bg-white dark:bg-[#050a15] text-amber-700 dark:text-amber-400 font-bold">In Progress</option>
                                      <option value="Answered" className="bg-white dark:bg-[#050a15] text-indigo-700 dark:text-indigo-400 font-bold">Answered</option>
                                      <option value="Resolved" className="bg-white dark:bg-[#050a15] text-emerald-700 dark:text-emerald-400 font-bold">Resolved</option>
                                    </select>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>

              </div>

            </div>

          </div>
        )}

      </div>
    </div>
  );
}

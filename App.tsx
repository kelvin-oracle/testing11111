import "./env-init";
import { Capacitor } from "@capacitor/core";
import React, { useState, useEffect } from "react";
import {
  BrowserRouter,
  HashRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { Profile } from "./types";
import { openLink } from "./services/downloadService";
import { ErrorBoundary } from "./errors";
import BackButtonHandler from "./components/BackButtonHandler";
import ElectronMenuHandler from "./components/ElectronMenuHandler";
import Layout from "./components/Layout";
import DownloadProgressToast from "./components/DownloadProgressToast";
import UploadProgressToast from "./components/UploadProgressToast";
import InstallAppToast from "./components/InstallAppToast";
import AuthLayout from "./components/AuthLayout";
import LoginInitialQuery from "./pages/LoginInitialQuery";
import PasswordConfirmation from "./pages/PasswordConfirmation";
import ForgotPassword from "./pages/ForgotPassword";
import PasswordResetStepOne from "./pages/PasswordResetStepOne";
import PasswordResetStepTwo from "./pages/PasswordResetStepTwo";
import SignUpStepOne from "./pages/SignUpStepOne";
import SignUpStepTwo from "./pages/SignUpStepTwo";
import SignUpStepThree from "./pages/SignUpStepThree";
import Dashboard from "./pages/Dashboard";
import Assignments from "./pages/Assignments";
import AssignmentView from "./pages/AssignmentView";
import AssignmentCreation from "./pages/AssignmentCreation";
import RetakerRegistration from "./pages/RetakerRegistration";
import StudentEmailPrompt from "./components/StudentEmailPrompt";
import PastSemesters from "./pages/PastSemesters";
import AdminAssignmentView from "./pages/AdminAssignmentView";
import Resources from "./pages/Resources";
import UsersAdmin from "./pages/UsersAdmin";
import ApprovalsAdmin from "./pages/ApprovalsAdmin";
import Groups from "./pages/Groups";
import GroupCreationView from "./pages/GroupCreationView";
import AdminGroupsView from "./pages/AdminGroupsView";
import UserGroupsView from "./pages/UserGroupsView";
import GroupAssignmentView from "./pages/GroupAssignmentView";
import ProfilePage from "./pages/ProfilePage";
import NotificationCenter from "./pages/NotificationCenter";
import Communications from "./pages/Communications";
import PublicPolicies from "./pages/PublicPolicies";
import Timetable from "./pages/Timetable";
import DownloadPage from "./pages/DownloadPage";
import UnifiedLoader from "./components/UnifiedLoader";
import DownloadManager from "./components/DownloadManager";
import {
  AlertCircle,
  RefreshCw,
  ShieldAlert,
  ArrowRight,
  Download,
  X,
  WifiOff,
} from "lucide-react";
import {
  getPendingSubmissions,
  removePendingSubmission,
} from "./services/offlineService";

// Capacitor Core

import { App as CapApp } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";
import { PushNotifications } from "@capacitor/push-notifications";
import { LocalNotifications } from "@capacitor/local-notifications";
import { downloadFile, openLocalFile } from "./services/downloadService";
import {
  initializeNotificationChannels,
  scheduleAssignmentReminders,
  scheduleTimetableNotifications,
} from "./services/notificationScheduler";
import { generateSemesterEvents, DBEvent } from "./utils/calendarUtils";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AlertProvider } from "./components/AlertProvider";

const isElectron = navigator.userAgent.toLowerCase().indexOf(' electron/') > -1;
const Router = (Capacitor.isNativePlatform() || isElectron) ? HashRouter : BrowserRouter;
const queryClient = new QueryClient();

const App: React.FC = () => {
  console.log("[BOOT] App component initialized");
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activeSemesterId, setActiveSemesterId] = useState<string | null>(null);
  const [activeSemesterModuleIds, setActiveSemesterModuleIds] = useState<
    string[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [registryReady, setRegistryReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);

  // Policy Enforcement State
  const [showPolicyBlocker, setShowPolicyBlocker] = useState(false);
  const [systemPolicyVersion, setSystemPolicyVersion] = useState(0);

  // Update Logic State
  const [updateAvailable, setUpdateAvailable] = useState<any>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [downloadingUpdate, setDownloadingUpdate] = useState(false);

  // Smart Banner State
  const [showSmartBanner, setShowSmartBanner] = useState(false);

  // Offline State
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncing, setSyncing] = useState(false);



  useEffect(() => {
    const handleStatusChange = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", handleStatusChange);
    window.addEventListener("offline", handleStatusChange);
    return () => {
      window.removeEventListener("online", handleStatusChange);
      window.removeEventListener("offline", handleStatusChange);
    };
  }, []);

  // Sync Logic
  useEffect(() => {
    if (isOnline) {
      processOfflineQueue();
    }
  }, [isOnline]);

  const processOfflineQueue = async () => {
    try {
      const pending = await getPendingSubmissions();
      if (pending.length > 0) {
        setSyncing(true);
        for (const item of pending) {
          try {
            // Re-attempt upload logic
            const fileExt = item.file.name.split(".").pop();
            const fileName = `${item.assignmentId}/${
              item.userId
            }_${Date.now()}.${fileExt}`;

            await supabase.storage
              .from("submissions")
              .upload(fileName, item.file);
            const {
              data: { publicUrl },
            } = supabase.storage.from("submissions").getPublicUrl(fileName);

            await supabase.from("submissions").insert([
              {
                assignment_id: item.assignmentId,
                user_id: item.userId,
                file_url: publicUrl,
                submitted_at: new Date().toISOString(),
                original_filename: item.file.name,
                status: "SUBMITTED",
              },
            ]);

            // Remove from queue if successful
            await removePendingSubmission(item.id);
          } catch (e) {
            console.error("Sync failed for item", item.id, e);
          }
        }
        alert("Offline submissions synchronized.");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    const initNativeNode = async () => {
      console.log("[BOOT] Initializing native node...");
      // Logic for Update Check (Native Only)
      if (Capacitor.isNativePlatform()) {
        console.log("[BOOT] Native platform detected.");
        try {
          if (Capacitor.isPluginAvailable("App")) {
            const info = await CapApp.getInfo();
            const currentBuild = parseInt(info.build);
            console.log("[BOOT] Current build:", currentBuild);

            // Check against DB
            const { data: latest } = await supabase
              .from("app_releases")
              .select("*")
              .eq("platform", "ANDROID") // Assuming Android for native APK updates
              .order("build_number", { ascending: false })
              .limit(1)
              .maybeSingle();

            if (latest && latest.build_number > currentBuild) {
              console.log("[BOOT] Update available:", latest.version);
              setUpdateAvailable(latest);
              setShowUpdateModal(true);
            }
          }
        } catch (e) {
          console.warn("Update check failed:", e);
        }
      } else {
        console.log("[BOOT] Web platform detected.");
        // Logic for Smart Banner (Web Mobile Only)
        const userAgent =
          navigator.userAgent || navigator.vendor || (window as any).opera;
        const isMobile = /android|iPad|iPhone|iPod/i.test(userAgent);
        const isPWA =
          window.matchMedia("(display-mode: standalone)").matches ||
          (navigator as any).standalone ||
          document.referrer.includes("android-app://");

        if (
          isMobile &&
          !isPWA &&
          !window.location.hash.includes("download-app")
        ) {
          try {
            const lastSeenStr = localStorage.getItem(
              "civilhub_smartbanner_last"
            );
            const lastSeen = lastSeenStr ? parseInt(lastSeenStr) : 0;
            const shouldShow = Date.now() - lastSeen > 30 * 24 * 60 * 60 * 1000;

            if (shouldShow) {
              setShowSmartBanner(true);
              localStorage.setItem(
                "civilhub_smartbanner_last",
                Date.now().toString()
              );
              setTimeout(() => {
                setShowSmartBanner(false);
              }, 5000);
            }
          } catch (e) {
            console.error(e);
          }
        }
      }

      if (!Capacitor.isNativePlatform()) {
        console.log("[BOOT] Skipping native bridge initialization.");
        return;
      }

      try {
        console.log("[BOOT] Initializing notification channels...");
        await initializeNotificationChannels();

        if (Capacitor.isPluginAvailable("StatusBar")) {
          console.log("[BOOT] Setting status bar style...");
          await StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
          await StatusBar.setBackgroundColor({ color: "#020617" }).catch(
            () => {}
          );
        }
        if (Capacitor.isPluginAvailable("App")) {
          CapApp.addListener("backButton", ({ canGoBack }) => {
            if (!canGoBack) CapApp.exitApp();
            else window.history.back();
          });
        }

        // Listener for Local Notification Action Clicks (Download Complete / Deadline)
        LocalNotifications.addListener(
          "localNotificationActionPerformed",
          async (payload) => {
            const extra = payload.notification.extra;
            if (extra) {
              if (extra.filePath) {
                // Open Downloaded File
                await openLocalFile(extra.filePath);
              } else if (extra.type === "DEADLINE" && extra.assignmentId) {
                // Deep link to Assignment
                window.location.hash = `/assignments/${extra.assignmentId}`;
              } else if (extra.type === "MAIL" && extra.mailId) {
                if (payload.actionId === "open" || payload.actionId === "tap") {
                  window.location.hash = `/mail?id=${extra.mailId}`;
                } else if (payload.actionId === "dismiss") {
                  // Just dismiss, the notification is already cleared
                }
              } else if (extra.type === "CUSTOM_BROADCAST") {
                if (payload.actionId === "view" || payload.actionId === "tap") {
                  // Dispatch event to show overlay
                  window.dispatchEvent(
                    new CustomEvent("show-broadcast-overlay", {
                      detail: {
                        subject: extra.subject,
                        message: extra.message,
                      },
                    })
                  );
                } else if (payload.actionId === "dismiss") {
                  // Just dismiss
                }
              }
            }
          }
        );
      } catch (e) {
        console.warn("Hardware bridge delayed:", e);
      }
      console.log("[BOOT] Native node initialization complete.");
    };
    initNativeNode();

    // Electron notification click listener
    if ((window as any).electron) {
      try {
        const electronObj = (window as any).electron;
        const onFunc =
          electronObj.on ||
          (electronObj.ipcRenderer && electronObj.ipcRenderer.on);
        if (typeof onFunc === "function") {
          onFunc.call(
            electronObj.ipcRenderer || electronObj,
            "notification-clicked",
            (extra: any) => {
              if (extra) {
                if (extra.type === "MAIL" && extra.mailId) {
                  window.location.hash = `/mail?id=${extra.mailId}`;
                } else if (extra.type === "CUSTOM_BROADCAST") {
                  window.dispatchEvent(
                    new CustomEvent("show-broadcast-overlay", {
                      detail: {
                        subject: extra.subject,
                        message: extra.message,
                      },
                    })
                  );
                }
              }
            }
          );
        }
      } catch (e) {
        console.warn("Electron notification listener failed:", e);
      }
    }
  }, []);

  // Background Sync for Notifications
  useEffect(() => {
    const syncLocalNotifications = async () => {
      if (!Capacitor.isNativePlatform() || !user || !activeSemesterId) return;
      try {
        // 1. Sync Timetable
        const { data: dbEvents } = await supabase
          .from("calendar_events")
          .select("*");
        const { data: semSettings } = await supabase
          .from("semesters")
          .select("*")
          .eq("id", activeSemesterId)
          .single();
        if (dbEvents && semSettings) {
          const startStr = semSettings.start_date || new Date().toISOString();
          const endStr =
            semSettings.end_date ||
            new Date(
              new Date().setMonth(new Date().getMonth() + 4)
            ).toISOString();
          const generated = generateSemesterEvents(
            dbEvents as DBEvent[],
            new Date(startStr),
            new Date(endStr)
          );

          const now = new Date();
          const maxDate = new Date(
            now.getTime() + 4 * 30 * 24 * 60 * 60 * 1000
          );
          const limitDate = semSettings.end_date
            ? new Date(
                Math.min(
                  maxDate.getTime(),
                  new Date(semSettings.end_date).getTime()
                )
              )
            : maxDate;

          const futureEvents = generated.filter(
            (e) => e.start > now && e.start <= limitDate
          );
          await scheduleTimetableNotifications(futureEvents);
        }

        // 2. Sync Assignments
        const { data: assignments } = await supabase
          .from("assignments")
          .select("*")
          .in("module_id", activeSemesterModuleIds)
          .eq("status", "PUBLISHED")
          .gte("deadline", new Date().toISOString());

        if (assignments && assignments.length > 0) {
          await scheduleAssignmentReminders(assignments as any[]);
        }
      } catch (err) {
        console.error("[Scheduler] Global Sync Failed:", err);
      }
    };

    syncLocalNotifications();
  }, [user, activeSemesterId, activeSemesterModuleIds]);

  // Separate effect for Push Notifications
  useEffect(() => {
    if (Capacitor.isNativePlatform() && user && profile) {
      registerPushNotifications(user.id);
    }
  }, [user, profile]);

  const registerPushNotifications = async (userId: string) => {
    try {
      if (Capacitor.getPlatform() === "android") {
        await PushNotifications.createChannel({
          id: "default",
          name: "Hub Alerts",
          description: "General registry updates and assignments",
          importance: 5,
          visibility: 1,
          sound: "default",
          vibration: true,
        });
      }

      let permStatus = await PushNotifications.checkPermissions();
      if (permStatus.receive === "prompt") {
        permStatus = await PushNotifications.requestPermissions();
      }

      if (permStatus.receive !== "granted") return;

      await PushNotifications.register();

      PushNotifications.addListener("registration", async (token) => {
        await supabase
          .from("profiles")
          .update({ push_token: token.value })
          .eq("id", userId);
      });

      PushNotifications.addListener(
        "pushNotificationActionPerformed",
        (notification) => {
          const data = notification.notification.data;
          if (data && data.url) {
            window.location.hash = data.url;
          } else {
            window.location.hash = "/notifications";
          }
        }
      );
    } catch (e) {
      console.error("Push Setup Exception:", e);
    }
  };

  useEffect(() => {
    const splashTimer = setTimeout(() => hideSplashScreen(), 6000);

    setTimeout(() => {
      console.log("[BOOT] Safety timeout triggered. Forcing loading false.");
      setLoading(false);
      setRegistryReady(true);
    }, 10000);
    const bootSequence = async () => {
      console.log("[BOOT] Starting boot sequence...");
      if (!isSupabaseConfigured) {
        console.error("[BOOT] Supabase not configured!");
        setError("Critical: Registry keys missing.");
        setLoading(false);
        return;
      }

      try {
        console.log("[BOOT] Fetching system settings...");
        const { data: settings } = await supabase
          .from("system_settings")
          .select("key, value");

        if (settings) {
          console.log("[BOOT] Applying system settings:", settings.length);
          const win = window as any;
          if (win.process && win.process.env) {
            settings.forEach((s: any) => {
              win.process.env[s.key] = s.value;
            });
          }
          const pVer = settings.find(
            (s: any) => s.key === "policy_version"
          )?.value;
          if (pVer) {
            console.log("[BOOT] Policy version:", pVer);
            setSystemPolicyVersion(parseInt(pVer));
          }
        }

        console.log("[BOOT] Setting registry ready.");
        setRegistryReady(true);

        console.log("[BOOT] Getting auth session...");
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;

        console.log("[BOOT] Session found:", !!session);
        if (session?.user) {
          console.log("[BOOT] User identified:", session.user.id);
          setUser(session.user);
          console.log("[BOOT] Fetching profile...");
          await fetchProfile(session.user.id);
          console.log("[BOOT] Subscribing to profile...");
          subscribeToProfile(session.user.id);
        } else {
          console.log("[BOOT] No session. Setting loading to false.");
          setLoading(false);
          if (Capacitor.isNativePlatform()) {
            await SplashScreen.hide({ fadeOutDuration: 400 });
          }
        }
      } catch (err: any) {
        console.error("[BOOT] Boot failure:", err);
        setError(
          `Link Refused: ${
            err.message || "Registry unstable. Check connection."
          }`
        );
        setLoading(false);
        if (Capacitor.isNativePlatform()) {
          await SplashScreen.hide({ fadeOutDuration: 400 });
        }
      }
    };

    bootSequence();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: any, session: any) => {
      console.log("[BOOT] Auth state changed:", event, !!session);
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
      }

      setUser(session?.user ?? null);

      if (session?.user) {
        console.log("[BOOT] User logged in. Fetching profile... Event:", event);
        if (event === "SIGNED_IN" && window.location.href.includes('login')) {
          setLoading(true);
        }
        fetchProfile(session.user.id);
      } else {
        console.log("[BOOT] User logged out.");
        setProfile(null);
        setLoading(false);
        if (Capacitor.isNativePlatform()) {
          SplashScreen.hide({ fadeOutDuration: 400 });
        }
      }
    });

    return () => {
      subscription.unsubscribe();
      clearTimeout(splashTimer);
      if (Capacitor.isNativePlatform()) {
        PushNotifications.removeAllListeners();
        LocalNotifications.removeAllListeners();
      }
    };
  }, []);

  useEffect(() => {
    if (profile && systemPolicyVersion > 0) {
      const userVer = profile.accepted_policy_version || 0;
      setShowPolicyBlocker(userVer < systemPolicyVersion);
    }
  }, [profile, systemPolicyVersion]);

  useEffect(() => {
    if (!loading && registryReady) hideSplashScreen();
  }, [loading, registryReady]);

  const hideSplashScreen = async () => {
    if (Capacitor.isNativePlatform()) {
      await SplashScreen.hide({ fadeOutDuration: 400 });
    }
  };

  const handleHardReload = () => {
    window.location.reload();
  };

  const handleAcceptNewPolicies = async () => {
    if (!profile) return;
    try {
      setLoading(true);
      const { error } = await supabase
        .from("profiles")
        .update({ accepted_policy_version: systemPolicyVersion })
        .eq("id", profile.id);
      if (error) throw error;
      setProfile({ ...profile, accepted_policy_version: systemPolicyVersion });
      setShowPolicyBlocker(false);
    } catch (err: any) {
      alert("Policy Sync Failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

    const fetchProfile = async (userId: string) => {
    try {
      const semQuery = supabase.from('semesters').select('id').eq('status', 'ACTIVE').limit(1).maybeSingle();
      const profileQuery = supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
      
      const [{ data: semData }, { data, error }] = await Promise.all([semQuery, profileQuery]);
      
      if (semData) {
        setActiveSemesterId(semData.id);
        const { data: modsData } = await supabase.from('course_modules').select('id').eq('semester_id', semData.id);
        if (modsData) {
          setActiveSemesterModuleIds(modsData.map(m => m.id));
        }
      }

      if (error) throw error;
      if (data) {
        localStorage.setItem('profile_checked', 'true');
        setProfile(data);
        await supabase.rpc("increment_login_count", { profile_id: userId });
      }
    } catch (err) {
      console.error("Handshake fail:", err);
    } finally {
      setLoading(false);
      if (Capacitor.isNativePlatform()) {
        await SplashScreen.hide({ fadeOutDuration: 400 });
      }
    }
  };

  const subscribeToProfile = (userId: string) => {
    const channel = supabase
      .channel(`profile-node-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${userId}`,
        },
        (payload: any) => setProfile(payload.new as Profile)
      )
      .subscribe();

    const notifChannel = supabase
      .channel(`notifs-node-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "user_notifications",
          filter: `user_id=eq.${userId}`,
        },
        async (payload: any) => {
          if (Capacitor.isNativePlatform()) {
            try {
              const newNotif = payload.new;
              await LocalNotifications.schedule({
                notifications: [
                  {
                    id: Math.floor(Math.random() * 100000),
                    title: newNotif.title,
                    body: newNotif.body,
                    schedule: { at: new Date(Date.now() + 1000) },
                    extra: { link: newNotif.link }
                  }
                ]
              });
            } catch(e) {
              console.error(e);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(notifChannel);
    };
  };

  const performUpdate = async () => {
    if (!updateAvailable) return;
    setDownloadingUpdate(true);
    try {
      const filename = `civil_hub_update_v${updateAvailable.version}.apk`;
      await downloadFile(
        updateAvailable.file_url,
        filename,
        "application/vnd.android.package-archive"
      );

      setTimeout(() => {
        setDownloadingUpdate(false);
        if (!updateAvailable.mandatory) setShowUpdateModal(false);
      }, 5000);
    } catch (err: any) {
      alert("Update Download Failed: " + err.message);
      setDownloadingUpdate(false);
    }
  };

  const SyncBanner = () => (
    <div className="fixed top-0 left-0 right-0 z-[1000] bg-indigo-600 text-white p-2 text-center text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 animate-in slide-in-from-top">
      <RefreshCw className="w-3 h-3 animate-spin" /> Synchronizing Offline
      Submissions...
    </div>
  );

  const OfflineBanner = () => (
    <div className="fixed top-0 left-0 right-0 z-[1000] bg-slate-800 text-slate-400 p-2 text-center text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 animate-in slide-in-from-top">
      <WifiOff className="w-3 h-3" /> Offline Mode Active
    </div>
  );

  const handleOpenApp = () => {
    // Try to open the app via Intent (Android)
    const intentUrl =
      "intent://civil.kelvinsunday.site/#Intent;scheme=https;package=site.kelvinsunday.civilhub;end";
    window.location.href = intentUrl;
  };

  if (error)
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-950 p-6">
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-10 max-w-md w-full text-center space-y-6 shadow-2xl animate-in zoom-in-95">
          <div className="w-16 h-16 bg-rose-500/20 text-rose-500 rounded-2xl flex items-center justify-center mx-auto border border-rose-500/20">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-black text-white uppercase tracking-tight">
            Handshake Failed
          </h1>
          <p className="text-slate-400 text-sm font-medium leading-relaxed italic">
            "{error}"
          </p>
          <button
            onClick={handleHardReload}
            className="w-full py-4 bg-emerald-600 text-white font-black rounded-2xl text-[10px] uppercase tracking-widest shadow-xl flex items-center justify-center gap-3 active:scale-95 transition-all"
          >
            <RefreshCw className="w-4 h-4" /> Reset Link
          </button>
        </div>
      </div>
    );

  if (loading || !registryReady)
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-950 text-emerald-500">
        <div className="flex flex-col items-center gap-6">
          <UnifiedLoader />
          {!localStorage.getItem('profile_checked') && <p className="text-xs font-black uppercase tracking-widest text-emerald-500 animate-pulse">
            Checking profile...
          </p>}
        </div>
      </div>
    );

  const needsStudentEmail =
    profile &&
    (!profile.student_email || profile.student_email.trim() === "");
  const needsUpdate =
    profile && (profile as any).update_required_fields?.length > 0;
  const needsRegistration =
    profile?.is_retaker &&
    !localStorage.getItem("skip_retake_" + activeSemesterId) &&
    activeSemesterId &&
    activeSemesterModuleIds.length > 0 &&
    !(profile?.retake_courses || []).some((courseId) =>
      activeSemesterModuleIds.includes(courseId)
    );

  const PolicyBlocker = () => (
    <div className="fixed inset-0 z-[999] bg-slate-900 flex items-center justify-center p-6">
      <div className="bg-brand-surface border border-slate-700 rounded-[3rem] w-full max-w-lg p-10 text-center shadow-2xl">
        <div className="w-20 h-20 bg-rose-500/10 text-rose-500 rounded-[2rem] flex items-center justify-center mx-auto border-2 border-rose-500/20 mb-6">
          <ShieldAlert className="w-10 h-10" />
        </div>
        <h1 className="text-2xl font-black text-white uppercase tracking-tight mb-4">
          Policy Update Required
        </h1>
        <p className="text-slate-400 text-xs font-bold leading-relaxed mb-8 uppercase tracking-wide">
          We have updated our Privacy Policy and Terms of Conditions. You must
          review and accept the new protocols to maintain Hub access.
        </p>
        <div className="flex flex-col gap-3">
          <button
            onClick={() => openLink("/#/policies")}
            className="w-full py-4 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all"
          >
            Read Updated Policies
          </button>
          <button
            onClick={handleAcceptNewPolicies}
            className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl flex items-center justify-center gap-2 hover:bg-emerald-500 transition-all active:scale-95"
          >
            Accept & Continue <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={async () => {
              await supabase.auth.signOut();
              window.location.href = "/login";
            }}
            className="w-full py-4 text-rose-500 font-black uppercase text-[9px] tracking-widest hover:underline"
          >
            Reject & Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  const UpdateModal = () => (
    <div className="fixed inset-0 z-[1000] bg-slate-950/95 backdrop-blur-xl flex items-center justify-center p-6 animate-in fade-in">
      <div className="bg-brand-surface border border-slate-700 rounded-[3rem] w-full max-w-md p-8 relative shadow-2xl">
        {!updateAvailable.mandatory && !downloadingUpdate && (
          <button
            onClick={() => setShowUpdateModal(false)}
            className="absolute top-6 right-6 p-2 rounded-xl hover:bg-white/5 text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        )}
        <div className="text-center">
          <div className="w-20 h-20 bg-emerald-500 rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-lg shadow-emerald-500/20">
            <Download className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-black text-white uppercase tracking-tight">
            New Version Available
          </h2>
          <p className="text-emerald-400 text-xs font-black uppercase tracking-widest mt-2 mb-6">
            v{updateAvailable.version}
          </p>

          <div className="bg-black/20 rounded-2xl p-4 text-left border border-white/5 mb-8 max-h-32 overflow-y-auto no-scrollbar">
            <p className="text-[10px] text-slate-400 font-bold uppercase mb-1">
              Release Notes:
            </p>
            <p className="text-sm text-slate-300 leading-relaxed font-medium italic">
              "{updateAvailable.release_notes}"
            </p>
          </div>

          <button
            onClick={performUpdate}
            disabled={downloadingUpdate}
            className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl flex items-center justify-center gap-3 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100"
          >
            {downloadingUpdate ? (
              <UnifiedLoader size="sm" variant="light" />
            ) : (
              "Update Now"
            )}
          </button>
          {updateAvailable.mandatory && (
            <p className="text-[9px] text-rose-500 font-black uppercase tracking-widest mt-4">
              Critical Update Required
            </p>
          )}
        </div>
      </div>
    </div>
  );

  const handleAppChoice = (choice: "opened" | "installed" | "dismissed") => {
    setShowSmartBanner(false);
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "SET_APP_CHOICE",
        choice,
      });
    }
  };

  const SmartBanner = () => (
    <div className="fixed bottom-0 left-0 right-0 z-[900] bg-slate-900 border-t border-white/10 p-4 pb-safe animate-in slide-in-from-bottom-full duration-500 shadow-2xl">
      <div className="max-w-xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-xs font-black text-white uppercase">
              Civil Class Hub
            </p>
            <p className="text-[9px] text-slate-400 font-bold">
              Use the native app for better experience
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleAppChoice("dismissed")}
            className="p-2 rounded-xl text-slate-500 hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              handleOpenApp();
              handleAppChoice("opened");
            }}
            className="bg-white/10 text-white border border-white/20 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest shadow-sm hover:bg-white/20 transition-all"
          >
            Open App
          </button>
          <button
            onClick={() => {
              window.location.hash = "/download-app";
              handleAppChoice("installed");
            }}
            className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg hover:bg-emerald-500 transition-all"
          >
            Install
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <ErrorBoundary context="App Root">
      <QueryClientProvider client={queryClient}>
        <AlertProvider>
          <Router>
            <BackButtonHandler />
            <ElectronMenuHandler />
            <DownloadManager />
            {syncing && <SyncBanner />}
            {!isOnline && !syncing && <OfflineBanner />}

            {showUpdateModal && updateAvailable && <UpdateModal />}
            {showSmartBanner && <SmartBanner />}

            {needsStudentEmail && (
              <StudentEmailPrompt
                profile={profile}
                onComplete={() => fetchProfile(profile.id)}
              />
            )}
            <Routes>
              <Route path="/policies" element={<PublicPolicies />} />
              <Route path="/download-app" element={<DownloadPage />} />

              {recoveryMode ? (
                <Route element={<AuthLayout />}>
                  <Route path="*" element={<PasswordResetStepTwo />} />
                </Route>
              ) : user ? (
                <Route
                  element={
                    showPolicyBlocker ? (
                      <PolicyBlocker />
                    ) : (
                      <Layout
                        profile={profile}
                        needsRegistration={needsRegistration}
                      />
                    )
                  }
                >
                  {needsRegistration ? (
                    <Route
                      path="*"
                      element={
                        <RetakerRegistration
                          profile={profile}
                          onComplete={() => fetchProfile(profile.id)}
                        />
                      }
                    />
                  ) : needsUpdate ? (
                    <>
                      <Route
                        path="/profile"
                        element={<ProfilePage profile={profile} />}
                      />
                      <Route
                        path="*"
                        element={<Navigate to="/profile" replace />}
                      />
                    </>
                  ) : (
                    <>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/timetable" element={<Timetable />} />
                      <Route path="/pastsems" element={<PastSemesters />} />
                      <Route path="/assignments" element={<Assignments />} />
                      <Route
                        path="/assignments/:id"
                        element={<AssignmentView />}
                      />
                      <Route
                        path="/assignments/create"
                        element={<AssignmentCreation />}
                      />
                      <Route
                        path="/assignments/edit/:id"
                        element={<AssignmentCreation />}
                      />
                      <Route
                        path="/assignments/admin/:id"
                        element={<AdminAssignmentView />}
                      />
                      <Route path="/resources" element={<Resources />} />
                      <Route path="/users" element={<UsersAdmin />} />
                      <Route path="/approvals" element={<ApprovalsAdmin />} />
                      <Route
                        path="/approvals/:requestId"
                        element={<ApprovalsAdmin />}
                      />
                      <Route
                        path="/groups"
                        element={<Groups profile={profile} />}
                      />
                      <Route
                        path="/groups/create"
                        element={<GroupCreationView />}
                      />
                      <Route
                        path="/groups/edit/:collectionId"
                        element={<GroupCreationView />}
                      />
                      <Route
                        path="/groups/admin"
                        element={<AdminGroupsView />}
                      />
                      <Route
                        path="/groups/view"
                        element={<UserGroupsView profile={profile} />}
                      />
                      <Route
                        path="/groups/view/:groupId"
                        element={<UserGroupsView profile={profile} />}
                      />
                      <Route
                        path="/groups/:groupId/assignments/:assignmentId"
                        element={<GroupAssignmentView />}
                      />
                      <Route
                        path="/communications"
                        element={<Communications profile={profile} />}
                      />
                      <Route
                        path="/profile"
                        element={<ProfilePage profile={profile} />}
                      />
                      <Route
                        path="/notifications"
                        element={<NotificationCenter />}
                      />

                      <Route
                        path="/login"
                        element={<Navigate to="/" replace />}
                      />
                      <Route
                        path="/signup"
                        element={<Navigate to="/" replace />}
                      />
                      <Route
                        path="/forgot-password"
                        element={<Navigate to="/" replace />}
                      />

                      <Route path="*" element={<Navigate to="/" replace />} />
                    </>
                  )}
                </Route>
              ) : (
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<LoginInitialQuery />} />
                  <Route
                    path="/login/password"
                    element={<PasswordConfirmation />}
                  />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route
                    path="/password-reset/:uid"
                    element={<PasswordResetStepOne />}
                  />
                  <Route
                    path="/password-reset-complete/:uid"
                    element={<PasswordResetStepTwo />}
                  />

                  <Route path="/signup" element={<SignUpStepOne />} />
                  <Route path="/signup/complete" element={<SignUpStepTwo />} />
                  <Route
                    path="/signup/security"
                    element={<SignUpStepThree />}
                  />

                  <Route path="/" element={<Navigate to="/login" replace />} />
                  <Route path="*" element={<Navigate to="/login" replace />} />
                </Route>
              )}
            </Routes>
            <InstallAppToast />
            <DownloadProgressToast />
            <UploadProgressToast />
          </Router>
        </AlertProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;

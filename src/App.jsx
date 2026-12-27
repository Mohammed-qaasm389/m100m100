import { lazy, Suspense, useEffect, useState } from "react";
import Clock from "./components/Clock";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import { ToastContainer, cssTransition, toast } from "react-toastify";

import {
  Menu,
  X,
  FileText,
  PlusCircle,
  Receipt,
  BarChart3,
  Settings as SettingsIcon,
  LogOut,
  Loader2,
} from "lucide-react";

import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

import { supabase, supabaseConfigError } from "./lib/supabase";
import { queryClient } from "./lib/queryClient";
import { queryKeys } from "./lib/queryKeys";
import { getSession, signOut } from "./services/authService";

import { ErrorBox, Loading } from "./ui";
import Login from "./pages/Login";
import Invoices from "./pages/Invoices";

// هاي الصفحات بتتحمّل بس وقت ما تنفتح
const InvoiceForm = lazy(() => import("./pages/InvoiceForm"));
const InvoiceView = lazy(() => import("./pages/InvoiceView"));
const Expenses = lazy(() => import("./pages/Expenses"));
const ExpenseForm = lazy(() => import("./pages/ExpenseForm"));
const ExpensePrint = lazy(() => import("./pages/ExpensePrint"));
const ProfitReport = lazy(() => import("./pages/ProfitReport"));
const Settings = lazy(() => import("./pages/Settings"));

// حركة التنبيهات
const iosTransition = cssTransition({
  enter: "ios-in",
  exit: "ios-out",
});

// تحويل الأخطاء إلى العربية
const getArabicError = (error) => {
  const message = error?.message?.toLowerCase() || "";

  if (
    message.includes("invalid login credentials") ||
    message.includes("invalid email or password")
  ) {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة";
  }

  if (message.includes("email not confirmed")) {
    return "يرجى تأكيد البريد الإلكتروني أولاً";
  }

  if (message.includes("too many requests") || message.includes("rate limit")) {
    return "عدد المحاولات كبير، يرجى المحاولة لاحقاً";
  }

  if (message.includes("network") || message.includes("fetch failed")) {
    return "تعذر الاتصال بالخادم، تحقق من الإنترنت";
  }

  if (message.includes("duplicate key")) {
    return "هذه البيانات موجودة مسبقاً";
  }

  if (message.includes("permission denied")) {
    return "ليس لديك صلاحية لتنفيذ هذه العملية";
  }

  if (message.includes("jwt") || message.includes("unauthorized")) {
    return "انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً";
  }

  return "حدث خطأ، يرجى المحاولة مرة أخرى";
};

// شاشة التحميل عند تشغيل المشروع
function FullScreenLoading() {
  return (
    <div
      role="status"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-[#f0f1f6]">
      <img
        src="/logo-icon-blue.png"
        alt="شركة الجميل"
        className="w-[280px] max-w-[80%] sm:w-[380px]"
      />
      <Loader2 className="h-20 w-20 animate-spin text-[#466bb0]" />
      <p className="text-2xl font-bold text-[#466bb0]">جارٍ التحميل…</p>
    </div>
  );
}

export default function App() {
  // الأصوات
  useEffect(() => {
    const sounds = {
      success: new Audio("/success.mp3"),
      error: new Audio("/error.mp3"),
      warning: new Audio("/error.mp3"),
    };

    const unlock = () => {
      Object.values(sounds).forEach((sound) => {
        sound.muted = true;

        sound
          .play()
          .then(() => {
            sound.pause();
            sound.currentTime = 0;
          })
          .catch(() => {})
          .finally(() => {
            sound.muted = false;
          });
      });
    };

    window.addEventListener("click", unlock, { once: true });

    const unsubscribe = toast.onChange((item) => {
      if (item.status !== "added") return;

      const sound = sounds[item.type];
      if (!sound) return;

      sound.currentTime = 0;
      sound.play().catch(() => {});
    });

    return () => {
      window.removeEventListener("click", unlock);
      unsubscribe();
    };
  }, []);

  return (
    <>
      <Content />

      <ToastContainer
        position="top-center"
        autoClose={3000}
        rtl
        transition={iosTransition}
        className="toast-lux"
      />
    </>
  );
}

function Content() {
  const [menuOpen, setMenuOpen] = useState(false);

  const location = useLocation();
  const reduceMotion = useReducedMotion();

  const session = useQuery({
    queryKey: queryKeys.session,
    queryFn: getSession,
    enabled: !!supabase,
    staleTime: Infinity,
  });

  // الخطأ بيطلع من مراقب React Query تحت
  const logout = useMutation({
    mutationFn: signOut,
  });

  // مراقبة جلسة Supabase
  useEffect(() => {
    if (!supabase) return;

    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      const old = queryClient.getQueryData(queryKeys.session);

      if (old?.user?.id !== next?.user?.id) {
        queryClient.removeQueries({
          predicate: (q) => q.queryKey[0] !== "session",
        });
      }

      queryClient.setQueryData(queryKeys.session, next);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  // إغلاق القائمة عند تغيير الصفحة
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // منع تمرير الصفحة عند فتح القائمة
  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleEscape = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  // مراقبة أخطاء React Query
  useEffect(() => {
    const showError = (event) => {
      if (event.type !== "updated" || event.action.type !== "error") {
        return;
      }

      const error = event.action.error;
      const message = getArabicError(error);

      toast.error(message, {
        toastId: message,
      });
    };

    const offQueries = queryClient.getQueryCache().subscribe(showError);

    const offMutations = queryClient.getMutationCache().subscribe(showError);

    return () => {
      offQueries();
      offMutations();
    };
  }, []);

  // شروط العرض بعد جميع Hooks
  if (supabaseConfigError) {
    return <ErrorBox error={supabaseConfigError} />;
  }

  if (session.isPending) return <div className="min-h-screen bg-[#f0f1f6]" />;

  if (session.error) {
    return <ErrorBox error={session.error} retry={session.refetch} />;
  }

  // غير المسجل: أي رابط يتحول إلى /login
  if (!session.data) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="*"
          element={<Navigate to="/login" replace state={{ from: location }} />}
        />
      </Routes>
    );
  }

  const userId = session.data.user.id;

  const links = [
    {
      to: "/",
      label: "الفواتير",
      icon: FileText,
      end: true,
    },
    {
      to: "/new",
      label: "فاتورة جديدة",
      icon: PlusCircle,
    },
    {
      to: "/expenses",
      label: "المصروفات",
      icon: Receipt,
    },
    {
      to: "/report",
      label: "تقرير الأرباح",
      icon: BarChart3,
    },
    {
      to: "/settings",
      label: "إعدادات المحل",
      icon: SettingsIcon,
    },
  ];

  const link = `
    btn-2
    flex items-center justify-center gap-2
    whitespace-nowrap rounded-md px-4 py-3
    hover:-translate-y-0.5
  `;

  const menuVariants = {
    hidden: {
      opacity: 0,
      y: reduceMotion ? 0 : -15,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reduceMotion ? 0 : 0.4,
        ease: [0.22, 1, 0.36, 1],
        staggerChildren: reduceMotion ? 0 : 0.08,
        delayChildren: reduceMotion ? 0 : 0.1,
      },
    },
    exit: {
      opacity: 0,
      y: reduceMotion ? 0 : -12,
      transition: {
        duration: reduceMotion ? 0 : 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: {
      opacity: 0,
      y: reduceMotion ? 0 : 16,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reduceMotion ? 0 : 0.4,
      },
    },
  };

  const handleLogout = () => {
    setMenuOpen(false);
    logout.mutate();
  };

  return (
    <div className="w-full max-w-none px-4 py-5 sm:px-6 lg:px-6">
      {/* HEADER */}

      <header
        className={`
          no-print relative mb-3 rounded-2xl
          border border-[#c9d8f5] bg-white
          p-3 shadow-sm
          xl:flex xl:items-center xl:justify-between xl:gap-6 xl:px-6
          ${menuOpen ? "z-[120]" : "z-40"}
        `}>
        <div className="flex min-h-[76px] items-center justify-between gap-4 sm:justify-center xl:shrink-0">
          {/* LOGO */}

          <NavLink
            to="/"
            onClick={() => setMenuOpen(false)}
            className="flex shrink-0 items-center">
            <img
              src="/logo-icon-blue.png"
              alt="شركة الجميل"
              className="
    h-auto w-[160px] max-w-full
    object-contain
    transition-transform duration-300
    hover:scale-105
    sm:w-[420px] xl:w-[280px]
  "
            />
          </NavLink>

          {/* MOBILE MENU BUTTON */}

          <motion.button
            type="button"
            whileTap={reduceMotion ? {} : { scale: 0.9 }}
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className="
              btn-2 flex h-12 w-12 shrink-0
              items-center justify-center p-0 sm:hidden
            ">
            <AnimatePresence mode="wait" initial={false}>
              {menuOpen ? (
                <motion.span
                  key="x"
                  initial={{ opacity: 0, rotate: -90, scale: 0.6 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 90, scale: 0.6 }}
                  transition={{ duration: 0.2 }}>
                  <X size={26} strokeWidth={2.5} />
                </motion.span>
              ) : (
                <motion.span
                  key="menu"
                  initial={{ opacity: 0, rotate: 90, scale: 0.6 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: -90, scale: 0.6 }}
                  transition={{ duration: 0.2 }}>
                  <Menu size={26} strokeWidth={2.5} />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>

        {/* DESKTOP LINKS */}

        <div className="mt-4 hidden flex-wrap items-center justify-center gap-3 border-t border-[#e3e9f7] pt-4 sm:flex xl:mt-0 xl:flex-1 xl:justify-end xl:border-t-0 xl:pt-0">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={link}>
              <Icon size={18} />
              {label}
            </NavLink>
          ))}

          <button
            className="btn-2 flex items-center gap-2 px-4 py-3 whitespace-nowrap hover:-translate-y-0.5"
            disabled={logout.isPending}
            onClick={handleLogout}>
            <LogOut size={18} />
            {logout.isPending ? "جارٍ تسجيل الخروج…" : "تسجيل الخروج"}
          </button>
        </div>
      </header>

      {/* الساعة والتاريخ */}
      <Clock />

      {/* MOBILE FULLSCREEN MENU */}

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="mobile-menu"
            key="mobile-menu"
            variants={menuVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="
              no-print fixed inset-0 z-[100]
              flex flex-col overflow-y-auto
              bg-[#f0f1f6] sm:hidden
            ">
            {/* MENU TOP */}

            <div
              className="
                flex min-h-[85px] items-center
                justify-between border-b border-[#c9d8f5]
                bg-white px-6
              ">
              <img
                src="/logo-icon-blue.png"
                alt="شركة الجميل"
                className="h-auto w-[90px] shrink-0 object-contain"
              />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="إغلاق القائمة"
                className="
                  flex h-11 w-11 shrink-0 items-center justify-center
                  rounded-xl border border-[#c9d8f5] bg-white
                  text-[#466bb0] transition-all duration-300
                  hover:bg-[#e3eafa] active:scale-90
                ">
                <X size={24} strokeWidth={2.5} />
              </button>
            </div>

            {/* MENU ITEMS */}

            <div className="flex flex-1 flex-col justify-center px-5 py-8">
              <motion.p
                variants={itemVariants}
                className="mb-5 text-sm font-bold text-[#7b8290]">
                تصفح الأقسام
              </motion.p>

              <div className="flex flex-col gap-3">
                {links.map(({ to, label, icon: Icon, end }) => (
                  <motion.div key={to} variants={itemVariants}>
                    <NavLink
                      to={to}
                      end={end}
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) => `
                        flex min-h-[64px] items-center
                        justify-between rounded-xl
                        border px-5 py-4
                        font-bold transition-all duration-300
                        active:scale-[0.98]
                        ${
                          isActive
                            ? "border-[#466bb0] bg-[#466bb0] text-white shadow-md"
                            : "border-[#d5dae2] bg-white text-[#466bb0] hover:border-[#466bb0] hover:bg-[#e3eafa]"
                        }
                      `}>
                      <span className="flex items-center gap-4">
                        <Icon size={23} />
                        <span className="text-lg">{label}</span>
                      </span>

                      <span className="text-xl opacity-60">←</span>
                    </NavLink>
                  </motion.div>
                ))}
              </div>

              {/* LOGOUT */}

              <motion.div variants={itemVariants} className="mt-6">
                <button
                  onClick={handleLogout}
                  disabled={logout.isPending}
                  className="
                    flex min-h-[58px] w-full
                    items-center justify-center gap-3
                    rounded-xl border border-red-200
                    bg-white px-5 py-4
                    font-bold text-red-600
                    transition-all duration-300
                    hover:bg-red-50 active:scale-[0.98]
                    disabled:opacity-50
                  ">
                  <LogOut size={21} />
                  {logout.isPending ? "جارٍ تسجيل الخروج…" : "تسجيل الخروج"}
                </button>
              </motion.div>

              <motion.p
                variants={itemVariants}
                className="mt-10 text-center text-xs text-[#7b8290]">
                شركة الجميل © {new Date().getFullYear()}
              </motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ErrorBox error={logout.error} />

      {/* ROUTES */}

      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Invoices userId={userId} />} />

          <Route
            path="/new"
            element={<InvoiceForm key="new" userId={userId} />}
          />

          <Route
            path="/edit/:id"
            element={<InvoiceForm key="edit" userId={userId} />}
          />

          <Route
            path="/invoice/:id"
            element={<InvoiceView userId={userId} />}
          />

          <Route path="/expenses" element={<Expenses userId={userId} />} />

          <Route
            path="/expenses/new"
            element={<ExpenseForm key="new" userId={userId} />}
          />

          <Route
            path="/expenses/edit/:id"
            element={<ExpenseForm key="edit" userId={userId} />}
          />

          <Route
            path="/expenses/print/:id"
            element={<ExpensePrint userId={userId} />}
          />

          <Route path="/report" element={<ProfitReport userId={userId} />} />

          <Route path="/settings" element={<Settings userId={userId} />} />

          {/* المسجل لو فتح /login يرجع للصفحة اللي كان طالبها */}
          <Route
            path="/login"
            element={<Navigate to={location.state?.from ?? "/"} replace />}
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  );
}

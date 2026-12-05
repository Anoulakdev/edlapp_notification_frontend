"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import moment from "moment";
import {
  CalendarCheck,
  Building,
  BarChart3,
  TrendingUp,
  RefreshCw,
  Zap,
  ChevronDown,
  ChevronRight,
  Receipt,
} from "lucide-react";
import { toast } from "react-toastify";
import { axiosInstance } from "@/lib/axiosInstance";
import { KipIcon } from "@/components/ui/KipIcon";
import {
  DayChartPaymentResponse,
  MonthChartPaymentResponse,
  BranchChartPaymentResponse,
} from "@/schemas/payment";
import { formatMoney, formatDisplayDate } from "./charts/chartUtils";
import { DailyPaymentChart, DayQuickMode } from "./charts/DailyPaymentChart";
import { MonthlyPaymentChart } from "./charts/MonthlyPaymentChart";
import { BranchPaymentChart } from "./charts/BranchPaymentChart";

interface AuthUserProfile {
  id: number;
  roleId: number | string;
  branchId?: number | null;
}

interface BranchOption {
  id: number;
  name: string;
  code: string;
}

export function PaymentDashboard() {
  const router = useRouter();

  // Auth & Roles
  const [currentUser, setCurrentUser] = useState<AuthUserProfile | null>(null);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");

  // Day Chart Filters & State (lazy initializers avoid calling moment on every render)
  const [dayFrom, setDayFrom] = useState<string>(() =>
    moment().subtract(14, "days").format("YYYY-MM-DD"),
  );
  const [dayTo, setDayTo] = useState<string>(() =>
    moment().format("YYYY-MM-DD"),
  );
  const [dayActiveQuick, setDayActiveQuick] = useState<DayQuickMode>("15d");
  const [dayData, setDayData] = useState<DayChartPaymentResponse | null>(null);
  const [loadingDay, setLoadingDay] = useState<boolean>(true);

  // Month Chart Filters & State
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [monthData, setMonthData] = useState<MonthChartPaymentResponse | null>(
    null,
  );
  const [loadingMonth, setLoadingMonth] = useState<boolean>(true);

  // Today Collection State
  const [todayData, setTodayData] = useState<{
    totalAmount: number;
    totalTransactions: number;
  }>({ totalAmount: 0, totalTransactions: 0 });
  const [loadingToday, setLoadingToday] = useState<boolean>(true);

  // Branch Chart Filters & State (Role 9 only - /payments/branchchart)
  const [branchDate, setBranchDate] = useState<string>(() =>
    moment().format("YYYY-MM-DD"),
  );
  const [branchData, setBranchData] =
    useState<BranchChartPaymentResponse | null>(null);
  const [loadingBranch, setLoadingBranch] = useState<boolean>(false);

  // AbortControllers to cancel in-flight requests on re-fetch or rapid change
  const dayAbortRef = useRef<AbortController | null>(null);
  const monthAbortRef = useRef<AbortController | null>(null);
  const todayAbortRef = useRef<AbortController | null>(null);
  const branchAbortRef = useRef<AbortController | null>(null);

  // Cleanup abort controllers on unmount
  useEffect(() => {
    return () => {
      dayAbortRef.current?.abort();
      monthAbortRef.current?.abort();
      todayAbortRef.current?.abort();
      branchAbortRef.current?.abort();
    };
  }, []);

  // Static display values computed once
  const yearsList = useMemo(
    () => Array.from({ length: 6 }, (_, i) => currentYear - i),
    [currentYear],
  );
  const todayDisplay = useMemo(() => moment().format("DD/MM/YYYY"), []);

  // Authenticate user & role check (with unmount cleanup + non-blocking branch fetch)
  useEffect(() => {
    let active = true;
    const authController = new AbortController();

    const checkAuth = async () => {
      try {
        const res = await axiosInstance.get<AuthUserProfile>("/auth/me", {
          signal: authController.signal,
        });
        if (!active) return;

        const user = res.data;
        const role = user?.roleId ? Number(user.roleId) : null;
        if (role !== null && [9, 10].includes(role)) {
          setCurrentUser(user);
          setAuthorized(true);

          // Load branch list in parallel without blocking chart API calls
          if (role === 9) {
            axiosInstance
              .get<BranchOption[]>("/branchs/selectbranch", {
                signal: authController.signal,
              })
              .then((branchRes) => {
                if (active) setBranches(branchRes.data || []);
              })
              .catch((bErr: any) => {
                if (
                  bErr?.code === "ERR_CANCELED" ||
                  bErr?.name === "CanceledError"
                ) {
                  return;
                }
                console.error("Failed to load branches:", bErr);
              });
          }
        } else {
          router.replace("/unauthorized");
        }
      } catch (err: any) {
        if (
          !active ||
          err?.code === "ERR_CANCELED" ||
          err?.name === "CanceledError"
        ) {
          return;
        }
        console.error("Auth check failed:", err);
        router.replace("/signin");
      }
    };

    void checkAuth();

    return () => {
      active = false;
      authController.abort();
    };
  }, [router]);

  // Fetch Day Chart Data
  const fetchDayChart = useCallback(async () => {
    if (!currentUser) return;
    if (dayFrom && dayTo && moment(dayFrom).isAfter(dayTo)) {
      return;
    }

    dayAbortRef.current?.abort();
    const controller = new AbortController();
    dayAbortRef.current = controller;

    try {
      setLoadingDay(true);
      const isRole9 = Number(currentUser.roleId) === 9;
      const endpoint = isRole9
        ? "/payments/daychart/selectbranch"
        : "/payments/daychart";

      const params: Record<string, string> = {};
      if (isRole9 && selectedBranchId) {
        params.branchId = selectedBranchId;
      }
      if (dayFrom) params.paymentDateFrom = dayFrom;
      if (dayTo) params.paymentDateTo = dayTo;

      const res = await axiosInstance.get<DayChartPaymentResponse>(endpoint, {
        params,
        signal: controller.signal,
      });
      if (dayAbortRef.current === controller) {
        setDayData(res.data);
      }
    } catch (err: any) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
      console.error("Failed to fetch day chart:", err);
      toast.error("ບໍ່ສາມາດດຶງຂໍ້ມູນສະຖິຕິລາຍວັນໄດ້");
    } finally {
      if (dayAbortRef.current === controller) {
        setLoadingDay(false);
      }
    }
  }, [currentUser, selectedBranchId, dayFrom, dayTo]);

  // Fetch Month Chart Data
  const fetchMonthChart = useCallback(async () => {
    if (!currentUser) return;

    monthAbortRef.current?.abort();
    const controller = new AbortController();
    monthAbortRef.current = controller;

    try {
      setLoadingMonth(true);
      const isRole9 = Number(currentUser.roleId) === 9;
      const endpoint = isRole9
        ? "/payments/monthchart/selectbranch"
        : "/payments/monthchart";

      const params: Record<string, string | number> = {
        year: selectedYear,
      };
      if (isRole9 && selectedBranchId) {
        params.branchId = selectedBranchId;
      }

      const res = await axiosInstance.get<MonthChartPaymentResponse>(endpoint, {
        params,
        signal: controller.signal,
      });
      if (monthAbortRef.current === controller) {
        setMonthData(res.data);
      }
    } catch (err: any) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
      console.error("Failed to fetch month chart:", err);
      toast.error("ບໍ່ສາມາດດຶງຂໍ້ມູນສະຖິຕິລາຍເດືອນໄດ້");
    } finally {
      if (monthAbortRef.current === controller) {
        setLoadingMonth(false);
      }
    }
  }, [currentUser, selectedBranchId, selectedYear]);

  // Fetch Today's Collection Data
  const fetchToday = useCallback(async () => {
    if (!currentUser) return;

    todayAbortRef.current?.abort();
    const controller = new AbortController();
    todayAbortRef.current = controller;

    try {
      setLoadingToday(true);
      const isRole9 = Number(currentUser.roleId) === 9;
      const endpoint = isRole9
        ? "/payments/daychart/selectbranch"
        : "/payments/daychart";

      const todayStr = moment().format("YYYY-MM-DD");
      const params: Record<string, string> = {
        paymentDateFrom: todayStr,
        paymentDateTo: todayStr,
      };
      if (isRole9 && selectedBranchId) {
        params.branchId = selectedBranchId;
      }

      const res = await axiosInstance.get<DayChartPaymentResponse>(endpoint, {
        params,
        signal: controller.signal,
      });
      if (todayAbortRef.current === controller) {
        setTodayData({
          totalAmount: res.data?.totalAmount ?? 0,
          totalTransactions: res.data?.totalTransactions ?? 0,
        });
      }
    } catch (err: any) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
      console.error("Failed to fetch today collection:", err);
    } finally {
      if (todayAbortRef.current === controller) {
        setLoadingToday(false);
      }
    }
  }, [currentUser, selectedBranchId]);

  // Fetch Branch Daily Chart Data (Role 9 only)
  const fetchBranchChart = useCallback(async () => {
    if (!currentUser || Number(currentUser.roleId) !== 9) return;

    branchAbortRef.current?.abort();
    const controller = new AbortController();
    branchAbortRef.current = controller;

    try {
      setLoadingBranch(true);
      const res = await axiosInstance.get<BranchChartPaymentResponse>(
        "/payments/branchchart",
        {
          params: branchDate ? { date: branchDate } : {},
          signal: controller.signal,
        },
      );
      if (branchAbortRef.current === controller) {
        setBranchData(res.data);
      }
    } catch (err: any) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
      console.error("Failed to fetch branch chart:", err);
      toast.error("ບໍ່ສາມາດດຶງຂໍ້ມູນສະຖິຕິແຍກຕາມສາຂາໄດ້");
    } finally {
      if (branchAbortRef.current === controller) {
        setLoadingBranch(false);
      }
    }
  }, [currentUser, branchDate]);

  // Trigger fetches asynchronously on filter changes (avoids sync setState in effect)
  useEffect(() => {
    if (!authorized || !currentUser) return;
    const timer = setTimeout(() => {
      void fetchDayChart();
    }, 0);
    return () => clearTimeout(timer);
  }, [authorized, currentUser, fetchDayChart]);

  useEffect(() => {
    if (!authorized || !currentUser) return;
    const timer = setTimeout(() => {
      void fetchMonthChart();
    }, 0);
    return () => clearTimeout(timer);
  }, [authorized, currentUser, fetchMonthChart]);

  useEffect(() => {
    if (!authorized || !currentUser) return;
    const timer = setTimeout(() => {
      void fetchToday();
    }, 0);
    return () => clearTimeout(timer);
  }, [authorized, currentUser, fetchToday]);

  useEffect(() => {
    if (!authorized || !currentUser || Number(currentUser.roleId) !== 9) return;
    const timer = setTimeout(() => {
      void fetchBranchChart();
    }, 0);
    return () => clearTimeout(timer);
  }, [authorized, currentUser, fetchBranchChart]);

  // Memoized callbacks to preserve React.memo on child chart components
  const handleChangeDayFrom = useCallback((val: string) => {
    setDayFrom(val);
    setDayActiveQuick("custom");
  }, []);

  const handleChangeDayTo = useCallback((val: string) => {
    setDayTo(val);
    setDayActiveQuick("custom");
  }, []);

  const handleQuickDate = useCallback(
    (mode: "7d" | "15d" | "30d" | "thisMonth") => {
      setDayActiveQuick(mode);
      const today = moment().format("YYYY-MM-DD");
      if (mode === "7d") {
        setDayFrom(moment().subtract(6, "days").format("YYYY-MM-DD"));
        setDayTo(today);
      } else if (mode === "15d") {
        setDayFrom(moment().subtract(14, "days").format("YYYY-MM-DD"));
        setDayTo(today);
      } else if (mode === "30d") {
        setDayFrom(moment().subtract(29, "days").format("YYYY-MM-DD"));
        setDayTo(today);
      } else if (mode === "thisMonth") {
        setDayFrom(moment().startOf("month").format("YYYY-MM-DD"));
        setDayTo(today);
      }
    },
    [],
  );

  // KPI Calculations
  const peakMonth = useMemo(() => {
    if (!monthData?.monthlySummary || monthData.monthlySummary.length === 0) {
      return null;
    }
    return [...monthData.monthlySummary].sort(
      (a, b) => (b.totalAmount || 0) - (a.totalAmount || 0),
    )[0];
  }, [monthData]);

  const isRole9 = Number(currentUser?.roleId) === 9;
  const isAnyLoading =
    loadingDay || loadingMonth || loadingToday || loadingBranch;

  if (authorized === null) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            ກຳລັງກວດສອບສິດການເຂົ້າເຖິງ...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full px-4 md:px-6 py-5 sm:py-6 space-y-4 sm:space-y-5"
      style={{ fontFamily: "'Noto Sans Lao', sans-serif" }}
    >
      {/* Top Header & Global Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-emerald-500/20 via-blue-500/10 to-indigo-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-2xs">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <h1
                className="text-2xl sm:text-3xl font-extrabold tracking-tight"
                style={{
                  color: "rgb(var(--text-primary))",
                  fontFamily: "var(--font-display)",
                }}
              >
                Dashboard ສະຖິຕິການຊຳລະເງິນ
              </h1>
            </div>
          </div>
        </div>

        {/* Global Controls: Branch Selector (Role 9) & Navigation to Payment List */}
        <div className="flex items-center gap-3 flex-wrap">
          {isRole9 && (
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900/60 px-3 py-1.5 rounded-2xl border border-slate-200/70 dark:border-slate-800">
              <Building className="w-4 h-4 text-blue-500 shrink-0" />
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                ສາຂາ:
              </span>
              <div className="relative inline-flex items-center">
                <select
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="pl-2 pr-7 py-1 rounded-xl text-xs font-semibold outline-none cursor-pointer bg-transparent text-slate-800 dark:text-slate-100 appearance-none"
                >
                  <option value="" className="dark:bg-slate-900">
                    ເລືອກສາຂາທັງໝົດ
                  </option>
                  {branches.map((b) => (
                    <option
                      key={b.id}
                      value={String(b.id)}
                      className="dark:bg-slate-900"
                    >
                      {b.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-1" />
              </div>
            </div>
          )}

          {/* Quick Refresh All */}
          <button
            type="button"
            onClick={() => {
              void fetchDayChart();
              void fetchMonthChart();
              void fetchToday();
              if (isRole9) {
                void fetchBranchChart();
              }
              toast.info("ກຳລັງອັບເດດຂໍ້ມູນລ່າສຸດ...");
            }}
            disabled={isAnyLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-2xl transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            title="ໂຫຼດຂໍ້ມູນໃໝ່"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                isAnyLoading ? "animate-spin text-blue-500" : ""
              }`}
            />
            <span className="hidden sm:inline">ອັບເດດ</span>
          </button>

          {/* Button to Payment Transactions Table */}
          <button
            type="button"
            onClick={() => router.push("/payment")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-xs font-bold rounded-2xl border border-blue-200/80 dark:border-blue-900/50 transition-all shadow-2xs active:scale-95 cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>ຕາຕະລາງລາຍການຊຳລະ</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Top 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {/* Card 1: ຍອດຊຳລະສະສົມຕະຫຼອດປີ */}
        <div
          className="group relative overflow-hidden p-5 rounded-3xl border shadow-xs transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5"
          style={{
            background: "rgb(var(--card))",
            borderColor: "rgb(var(--border))",
          }}
        >
          <div className="absolute -right-6 -top-6 w-28 h-28 bg-indigo-500/10 dark:bg-indigo-500/15 rounded-full blur-xl pointer-events-none group-hover:scale-125 transition-transform duration-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              ຍອດຊຳລະສະສົມ ປີ {selectedYear}
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-500/20">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            {loadingMonth ? (
              <div className="space-y-2 py-1">
                <div className="h-7 w-36 rounded-lg bg-slate-200/70 dark:bg-slate-700/60 animate-pulse" />
                <div className="h-3.5 w-28 rounded bg-slate-200/60 dark:bg-slate-700/50 animate-pulse" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 flex items-baseline gap-1.5">
                  <span>{formatMoney(monthData?.totalAmount ?? 0)}</span>
                  <span className="text-xs font-bold text-indigo-600/70 dark:text-indigo-400/70">
                    ກີບ
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                    <Receipt className="w-3 h-3 text-indigo-500" />
                    {monthData?.totalTransactions?.toLocaleString() ?? 0}
                  </span>
                  <span>ທຸລະກຳ</span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span className="text-[11px]">12 ເດືອນ</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Card 2: ຍອດຊຳລະຊ່ວງວັນທີ່ເລືອກ */}
        <div
          className="group relative overflow-hidden p-5 rounded-3xl border shadow-xs transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5"
          style={{
            background: "rgb(var(--card))",
            borderColor: "rgb(var(--border))",
          }}
        >
          <div className="absolute -right-6 -top-6 w-28 h-28 bg-emerald-500/10 dark:bg-emerald-500/15 rounded-full blur-xl pointer-events-none group-hover:scale-125 transition-transform duration-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              ຍອດຊຳລະຊ່ວງວັນທີ່ເລືອກ
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <KipIcon className="w-4 h-4" strokeWidth={2.4} />
            </div>
          </div>
          <div className="mt-3">
            {loadingDay ? (
              <div className="space-y-2 py-1">
                <div className="h-7 w-36 rounded-lg bg-slate-200/70 dark:bg-slate-700/60 animate-pulse" />
                <div className="h-3.5 w-32 rounded bg-slate-200/60 dark:bg-slate-700/50 animate-pulse" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 flex items-baseline gap-1.5">
                  <span>{formatMoney(dayData?.totalAmount ?? 0)}</span>
                  <span className="text-xs font-bold text-emerald-600/70 dark:text-emerald-400/70">
                    ກີບ
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                    <Receipt className="w-3 h-3 text-emerald-500" />
                    {dayData?.totalTransactions?.toLocaleString() ?? 0}
                  </span>
                  <span>ທຸລະກຳ</span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span className="truncate text-[11px]">
                    {formatDisplayDate(dayFrom, "DD/MM")} -{" "}
                    {formatDisplayDate(dayTo, "DD/MM/YYYY")}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Card 3: ເດືອນທີ່ມາຍອດສູງສຸດ */}
        <div
          className="group relative overflow-hidden p-5 rounded-3xl border shadow-xs transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5"
          style={{
            background: "rgb(var(--card))",
            borderColor: "rgb(var(--border))",
          }}
        >
          <div className="absolute -right-6 -top-6 w-28 h-28 bg-amber-500/10 dark:bg-amber-500/15 rounded-full blur-xl pointer-events-none group-hover:scale-125 transition-transform duration-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              ເດືອນທີ່ມາຍອດສູງສຸດ
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/20">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            {loadingMonth ? (
              <div className="space-y-2 py-1">
                <div className="h-7 w-28 rounded-lg bg-slate-200/70 dark:bg-slate-700/60 animate-pulse" />
                <div className="h-3.5 w-32 rounded bg-slate-200/60 dark:bg-slate-700/50 animate-pulse" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-amber-600 dark:text-amber-400 truncate">
                  {peakMonth && peakMonth.totalAmount > 0
                    ? peakMonth.monthName
                    : "-"}
                </div>
                <div className="flex items-center gap-1.5 mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {peakMonth && peakMonth.totalAmount > 0 ? (
                    <>
                      <span>ຍອດ:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {formatMoney(peakMonth.totalAmount)} ₭
                      </span>
                      <span className="text-[11px] text-slate-400">
                        ({peakMonth.transactionCount.toLocaleString()} ບິນ)
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-400">ບໍ່ມີຂໍ້ມູນການຊຳລະ</span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Card 4: ຍອດຊຳລະມື້ນີ້ */}
        <div
          className="group relative overflow-hidden p-5 rounded-3xl border shadow-xs transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5"
          style={{
            background: "rgb(var(--card))",
            borderColor: "rgb(var(--border))",
          }}
        >
          <div className="absolute -right-6 -top-6 w-28 h-28 bg-teal-500/10 dark:bg-teal-500/15 rounded-full blur-xl pointer-events-none group-hover:scale-125 transition-transform duration-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              ຍອດຊຳລະມື້ນີ້
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center border border-teal-500/20">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            {loadingToday ? (
              <div className="space-y-2 py-1">
                <div className="h-7 w-36 rounded-lg bg-slate-200/70 dark:bg-slate-700/60 animate-pulse" />
                <div className="h-3.5 w-28 rounded bg-slate-200/60 dark:bg-slate-700/50 animate-pulse" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-teal-600 dark:text-teal-400 flex items-baseline gap-1.5">
                  <span>{formatMoney(todayData.totalAmount)}</span>
                  <span className="text-xs font-bold text-teal-600/70 dark:text-teal-400/70">
                    ກີບ
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                    <Receipt className="w-3 h-3 text-teal-500" />
                    {todayData.totalTransactions.toLocaleString()}
                  </span>
                  <span>ທຸລະກຳ</span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {todayDisplay}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* CHART 1: Daily Payment Chart */}
      <DailyPaymentChart
        data={dayData}
        loading={loadingDay}
        dayFrom={dayFrom}
        dayTo={dayTo}
        activeQuick={dayActiveQuick}
        onChangeDayFrom={handleChangeDayFrom}
        onChangeDayTo={handleChangeDayTo}
        onQuickDate={handleQuickDate}
      />

      {/* CHART 2: Monthly Payment Chart */}
      <MonthlyPaymentChart
        data={monthData}
        loading={loadingMonth}
        selectedYear={selectedYear}
        yearsList={yearsList}
        peakMonth={peakMonth}
        onChangeYear={setSelectedYear}
      />

      {/* CHART 3: Branch Daily Payment Chart (19 Branches - Role 9 only) */}
      {isRole9 && (
        <BranchPaymentChart
          data={branchData}
          loading={loadingBranch}
          branchDate={branchDate}
          onChangeDate={setBranchDate}
        />
      )}
    </div>
  );
}

export default PaymentDashboard;

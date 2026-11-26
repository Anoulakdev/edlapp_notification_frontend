"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ChartOptions,
} from "chart.js";
import { Line, Bar } from "react-chartjs-2";
import { useTheme } from "next-themes";
import moment from "moment";
import {
  Calendar,
  CalendarCheck,
  Building,
  BarChart3,
  TrendingUp,
  RefreshCw,
  LineChart as LineChartIcon,
  Table as TableIcon,
  CalendarRange,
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
} from "@/schemas/payment";

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

const formatMoney = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "0";
  const num = typeof val === "string" ? parseFloat(val.replace(/,/g, "")) : val;
  return isNaN(num) ? "0" : Math.round(num).toLocaleString("en-US");
};

const formatCompactKip = (val: number): string => {
  if (!val || isNaN(val)) return "0";
  if (Math.abs(val) >= 1_000_000_000) {
    return `${(val / 1_000_000_000).toFixed(1)}B`;
  }
  if (Math.abs(val) >= 1_000_000) {
    return `${(val / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(val) >= 1_000) {
    return `${(val / 1_000).toFixed(0)}K`;
  }
  return val.toLocaleString("en-US");
};

export function PaymentDashboard() {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  // Auth & Roles
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [branches, setBranches] = useState<
    { id: number; name: string; code: string }[]
  >([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");

  // Day Chart Filters & State
  const [dayFrom, setDayFrom] = useState<string>(
    moment().subtract(14, "days").format("YYYY-MM-DD"),
  );
  const [dayTo, setDayTo] = useState<string>(moment().format("YYYY-MM-DD"));
  const [dayActiveQuick, setDayActiveQuick] = useState<
    "7d" | "15d" | "30d" | "thisMonth" | "custom"
  >("15d");
  const [dayChartType, setDayChartType] = useState<"bar" | "line">("bar");
  const [dayData, setDayData] = useState<DayChartPaymentResponse | null>(null);
  const [loadingDay, setLoadingDay] = useState<boolean>(true);
  const [showDayTable, setShowDayTable] = useState<boolean>(false);

  // Month Chart Filters & State
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [monthChartType, setMonthChartType] = useState<"bar" | "line">("bar");
  const [monthData, setMonthData] = useState<MonthChartPaymentResponse | null>(
    null,
  );
  const [loadingMonth, setLoadingMonth] = useState<boolean>(true);
  const [showMonthTable, setShowMonthTable] = useState<boolean>(false);

  // Today Collection State (Option 1)
  const [todayData, setTodayData] = useState<{
    totalAmount: number;
    totalTransactions: number;
  }>({ totalAmount: 0, totalTransactions: 0 });
  const [loadingToday, setLoadingToday] = useState<boolean>(true);

  // AbortControllers to cancel in-flight requests on re-fetch or rapid change
  const dayAbortRef = useRef<AbortController | null>(null);
  const monthAbortRef = useRef<AbortController | null>(null);
  const todayAbortRef = useRef<AbortController | null>(null);

  // Keep latest data in refs so Chart.js options don't recreate on every data change
  const dayDataRef = useRef<DayChartPaymentResponse | null>(null);
  dayDataRef.current = dayData;

  const monthDataRef = useRef<MonthChartPaymentResponse | null>(null);
  monthDataRef.current = monthData;

  // Cleanup abort controllers on unmount
  useEffect(() => {
    return () => {
      dayAbortRef.current?.abort();
      monthAbortRef.current?.abort();
      todayAbortRef.current?.abort();
    };
  }, []);

  // Year options list
  const yearsList = useMemo(() => {
    return Array.from({ length: 6 }, (_, i) => currentYear - i);
  }, [currentYear]);

  // Authenticate user & role check
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await axiosInstance.get("/auth/me");
        const user = res.data;
        const role = user?.roleId ? Number(user.roleId) : null;
        if (role !== null && [9, 10].includes(role)) {
          setCurrentUser(user);
          if (role === 9) {
            try {
              const branchRes = await axiosInstance.get(
                "/branchs/selectbranch",
              );
              setBranches(branchRes.data || []);
            } catch (bErr) {
              console.error("Failed to load branches:", bErr);
            }
          }
          setAuthorized(true);
        } else {
          router.replace("/unauthorized");
        }
      } catch (err) {
        console.error("Auth check failed:", err);
        router.replace("/signin");
      }
    };
    checkAuth();
  }, [router]);

  // Fetch Day Chart Data
  const fetchDayChart = useCallback(async () => {
    if (!currentUser) return;
    if (dayFrom && dayTo && moment(dayFrom).isAfter(dayTo)) {
      return;
    }
    try {
      dayAbortRef.current?.abort();
      const controller = new AbortController();
      dayAbortRef.current = controller;

      setLoadingDay(true);
      const isRole9 = Number(currentUser.roleId) === 9;
      const endpoint = isRole9
        ? "/payments/daychart/selectbranch"
        : "/payments/daychart";

      const params: Record<string, any> = {};
      if (isRole9 && selectedBranchId) {
        params.branchId = selectedBranchId;
      }
      if (dayFrom) params.paymentDateFrom = dayFrom;
      if (dayTo) params.paymentDateTo = dayTo;

      const res = await axiosInstance.get<DayChartPaymentResponse>(endpoint, {
        params,
        signal: controller.signal,
      });
      setDayData(res.data);
    } catch (err: any) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
      console.error("Failed to fetch day chart:", err);
      toast.error("ບໍ່ສາມາດດຶງຂໍ້ມູນສະຖິຕິລາຍວັນໄດ້");
    } finally {
      setLoadingDay(false);
    }
  }, [currentUser, selectedBranchId, dayFrom, dayTo]);

  // Fetch Month Chart Data
  const fetchMonthChart = useCallback(async () => {
    if (!currentUser) return;
    try {
      monthAbortRef.current?.abort();
      const controller = new AbortController();
      monthAbortRef.current = controller;

      setLoadingMonth(true);
      const isRole9 = Number(currentUser.roleId) === 9;
      const endpoint = isRole9
        ? "/payments/monthchart/selectbranch"
        : "/payments/monthchart";

      const params: Record<string, any> = {
        year: selectedYear,
      };
      if (isRole9 && selectedBranchId) {
        params.branchId = selectedBranchId;
      }

      const res = await axiosInstance.get<MonthChartPaymentResponse>(endpoint, {
        params,
        signal: controller.signal,
      });
      setMonthData(res.data);
    } catch (err: any) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
      console.error("Failed to fetch month chart:", err);
      toast.error("ບໍ່ສາມາດດຶງຂໍ້ມູນສະຖິຕິລາຍເດືອນໄດ້");
    } finally {
      setLoadingMonth(false);
    }
  }, [currentUser, selectedBranchId, selectedYear]);

  // Fetch Today's Collection Data
  const fetchToday = useCallback(async () => {
    if (!currentUser) return;
    try {
      todayAbortRef.current?.abort();
      const controller = new AbortController();
      todayAbortRef.current = controller;

      setLoadingToday(true);
      const isRole9 = Number(currentUser.roleId) === 9;
      const endpoint = isRole9
        ? "/payments/daychart/selectbranch"
        : "/payments/daychart";

      const todayStr = moment().format("YYYY-MM-DD");
      const params: Record<string, any> = {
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
      setTodayData({
        totalAmount: res.data?.totalAmount ?? 0,
        totalTransactions: res.data?.totalTransactions ?? 0,
      });
    } catch (err: any) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
      console.error("Failed to fetch today collection:", err);
    } finally {
      setLoadingToday(false);
    }
  }, [currentUser, selectedBranchId]);

  // Trigger fetches when parameters change
  useEffect(() => {
    if (authorized && currentUser) {
      fetchDayChart();
    }
  }, [authorized, currentUser, fetchDayChart]);

  useEffect(() => {
    if (authorized && currentUser) {
      fetchMonthChart();
    }
  }, [authorized, currentUser, fetchMonthChart]);

  useEffect(() => {
    if (authorized && currentUser) {
      fetchToday();
    }
  }, [authorized, currentUser, fetchToday]);

  // Handle Quick Date shortcuts for Daily Chart
  const handleQuickDate = (mode: "7d" | "15d" | "30d" | "thisMonth") => {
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
  };

  // KPI Calculations
  const peakMonth = useMemo(() => {
    if (!monthData?.monthlySummary || monthData.monthlySummary.length === 0) {
      return null;
    }
    return [...monthData.monthlySummary].sort(
      (a, b) => (b.totalAmount || 0) - (a.totalAmount || 0),
    )[0];
  }, [monthData]);

  // Chart Grid & Font Colors
  const gridColor = isDark
    ? "rgba(255, 255, 255, 0.06)"
    : "rgba(100, 116, 139, 0.08)";
  const tickColor = isDark
    ? "rgba(148, 163, 184, 0.75)"
    : "rgba(100, 116, 139, 0.75)";

  // --- DAY CHART SETUP ---
  const dayLabels = useMemo(() => {
    if (!dayData?.dailySummary) return [];
    return dayData.dailySummary.map((item) => item.displayDate || item.date);
  }, [dayData]);

  const dayAmounts = useMemo(() => {
    if (!dayData?.dailySummary) return [];
    return dayData.dailySummary.map((item) => item.totalAmount || 0);
  }, [dayData]);

  const dayCounts = useMemo(() => {
    if (!dayData?.dailySummary) return [];
    return dayData.dailySummary.map((item) => item.transactionCount || 0);
  }, [dayData]);

  const dayChartOptions: ChartOptions<"bar" | "line"> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false,
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: isDark
            ? "rgba(15, 23, 42, 0.95)"
            : "rgba(30, 41, 59, 0.95)",
          titleColor: "#ffffff",
          bodyColor: "#ffffff",
          borderColor: "rgb(16, 185, 129)",
          borderWidth: 1.5,
          padding: 12,
          cornerRadius: 12,
          usePointStyle: true,
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              const item = dayDataRef.current?.dailySummary[idx];
              return `📅 ວັນທີ: ${item?.displayDate || items[0]?.label || ""}`;
            },
            label: (context) => {
              const val = context.parsed.y ?? 0;
              const idx = context.dataIndex;
              const count =
                dayDataRef.current?.dailySummary[idx]?.transactionCount ?? 0;
              return [
                ` ຍອດຊຳລະ: ${val.toLocaleString("en-US")} ₭`,
                ` ຈຳນວນ: ${count.toLocaleString("en-US")} ລາຍການ`,
              ];
            },
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            color: tickColor,
            font: {
              size: 11,
              family: "'Noto Sans Lao', sans-serif",
            },
            callback: (val) => formatCompactKip(Number(val)),
          },
          grid: {
            color: gridColor,
          },
        },
        x: {
          ticks: {
            color: tickColor,
            font: {
              size: 11,
              family: "'Noto Sans Lao', sans-serif",
            },
            maxRotation: 45,
            minRotation: 0,
          },
          grid: {
            display: false,
          },
        },
      },
    }),
    [isDark, gridColor, tickColor],
  );

  const dayChartData = useMemo(() => {
    if (dayChartType === "line") {
      return {
        labels: dayLabels,
        datasets: [
          {
            label: "ຍອດຊຳລະ (ກີບ)",
            data: dayAmounts,
            borderColor: "rgb(16, 185, 129)",
            backgroundColor: isDark
              ? "rgba(16, 185, 129, 0.18)"
              : "rgba(16, 185, 129, 0.12)",
            borderWidth: 2.5,
            pointBackgroundColor: "rgb(16, 185, 129)",
            pointBorderColor: isDark ? "#0f172a" : "#ffffff",
            pointBorderWidth: 2,
            pointRadius: dayLabels.length > 20 ? 3 : 4.5,
            pointHoverRadius: 7,
            pointHoverBackgroundColor: "rgb(16, 185, 129)",
            pointHoverBorderColor: "#ffffff",
            pointHoverBorderWidth: 2,
            tension: 0.35,
            fill: true,
          },
        ],
      };
    }
    return {
      labels: dayLabels,
      datasets: [
        {
          label: "ຍອດຊຳລະ (ກີບ)",
          data: dayAmounts,
          backgroundColor: isDark
            ? "rgba(16, 185, 129, 0.75)"
            : "rgba(16, 185, 129, 0.85)",
          borderColor: "rgb(16, 185, 129)",
          borderWidth: 1,
          borderRadius: 8,
          borderSkipped: false,
          hoverBackgroundColor: "rgb(5, 150, 105)",
          barPercentage: 0.65,
        },
      ],
    };
  }, [dayChartType, dayLabels, dayAmounts, isDark]);

  // --- MONTH CHART SETUP ---
  const monthLabels = useMemo(() => {
    if (!monthData?.monthlySummary) return [];
    return monthData.monthlySummary.map((item) => item.monthName);
  }, [monthData]);

  const monthAmounts = useMemo(() => {
    if (!monthData?.monthlySummary) return [];
    return monthData.monthlySummary.map((item) => item.totalAmount || 0);
  }, [monthData]);

  const monthCounts = useMemo(() => {
    if (!monthData?.monthlySummary) return [];
    return monthData.monthlySummary.map((item) => item.transactionCount || 0);
  }, [monthData]);

  const monthChartOptions: ChartOptions<"bar" | "line"> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false,
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: isDark
            ? "rgba(15, 23, 42, 0.95)"
            : "rgba(30, 41, 59, 0.95)",
          titleColor: "#ffffff",
          bodyColor: "#ffffff",
          borderColor: "rgb(99, 102, 241)",
          borderWidth: 1.5,
          padding: 12,
          cornerRadius: 12,
          usePointStyle: true,
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              const item = monthDataRef.current?.monthlySummary[idx];
              return `📅 ເດືອນ: ${item?.monthName || items[0]?.label || ""}`;
            },
            label: (context) => {
              const val = context.parsed.y ?? 0;
              const idx = context.dataIndex;
              const count =
                monthDataRef.current?.monthlySummary[idx]?.transactionCount ??
                0;
              return [
                ` ຍອດຊຳລະ: ${val.toLocaleString("en-US")} ₭`,
                ` ຈຳນວນ: ${count.toLocaleString("en-US")} ລາຍການ`,
              ];
            },
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            color: tickColor,
            font: {
              size: 11,
              family: "'Noto Sans Lao', sans-serif",
            },
            callback: (val) => formatCompactKip(Number(val)),
          },
          grid: {
            color: gridColor,
          },
        },
        x: {
          ticks: {
            color: tickColor,
            font: {
              size: 11,
              family: "'Noto Sans Lao', sans-serif",
            },
            maxRotation: 45,
            minRotation: 0,
          },
          grid: {
            display: false,
          },
        },
      },
    }),
    [isDark, gridColor, tickColor],
  );

  const monthChartData = useMemo(() => {
    if (monthChartType === "line") {
      return {
        labels: monthLabels,
        datasets: [
          {
            label: "ຍອດຊຳລະ (ກີບ)",
            data: monthAmounts,
            borderColor: "rgb(99, 102, 241)",
            backgroundColor: isDark
              ? "rgba(99, 102, 241, 0.18)"
              : "rgba(99, 102, 241, 0.12)",
            borderWidth: 2.5,
            pointBackgroundColor: "rgb(99, 102, 241)",
            pointBorderColor: isDark ? "#0f172a" : "#ffffff",
            pointBorderWidth: 2,
            pointRadius: 5,
            pointHoverRadius: 7,
            pointHoverBackgroundColor: "rgb(99, 102, 241)",
            pointHoverBorderColor: "#ffffff",
            pointHoverBorderWidth: 2,
            tension: 0.35,
            fill: true,
          },
        ],
      };
    }
    return {
      labels: monthLabels,
      datasets: [
        {
          label: "ຍອດຊຳລະ (ກີບ)",
          data: monthAmounts,
          backgroundColor: isDark
            ? "rgba(99, 102, 241, 0.75)"
            : "rgba(99, 102, 241, 0.85)",
          borderColor: "rgb(99, 102, 241)",
          borderWidth: 1,
          borderRadius: 8,
          borderSkipped: false,
          hoverBackgroundColor: "rgb(79, 70, 229)",
          barPercentage: 0.65,
        },
      ],
    };
  }, [monthChartType, monthLabels, monthAmounts, isDark]);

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
      className="max-w-screen-2xl mx-auto px-4 md:px-6 py-5 sm:py-6 space-y-4 sm:space-y-5"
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
          {Number(currentUser?.roleId) === 9 && (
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
              fetchDayChart();
              fetchMonthChart();
              fetchToday();
              toast.info("ກຳລັງອັບເດດຂໍ້ມູນລ່າສຸດ...");
            }}
            disabled={loadingDay || loadingMonth || loadingToday}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-2xl transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            title="ໂຫຼດຂໍ້ມູນໃໝ່"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                loadingDay || loadingMonth || loadingToday
                  ? "animate-spin text-blue-500"
                  : ""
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
                {moment(dayFrom).format("DD/MM")} -{" "}
                {moment(dayTo).format("DD/MM/YYYY")}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: ເດືອນທີ່ມີຍອດສູງສຸດ */}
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
              ເດືອນທີ່ມີຍອດສູງສຸດ
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/20">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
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
          </div>
        </div>

        {/* Card 4: ຍອດຊຳລະມື້ນີ້ (Today's Collection) */}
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
                {moment().format("DD/MM/YYYY")}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* CHART 1: DAILY PAYMENT CHART (ສະຖິຕິການຊຳລະເງິນລາຍວັນ) */}
      {/* ============================================================== */}
      <div
        className="rounded-3xl border shadow-sm overflow-hidden transition-all duration-300"
        style={{
          background: "rgb(var(--card))",
          borderColor: "rgb(var(--border))",
        }}
      >
        {/* Card Header & Controls */}
        <div
          className="p-5 sm:p-6 border-b flex flex-col gap-4"
          style={{ borderColor: "rgb(var(--border))" }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    className="text-lg sm:text-xl font-bold tracking-tight"
                    style={{ color: "rgb(var(--text-primary))" }}
                  >
                    ສະຖິຕິການຊຳລະເງິນລາຍວັນ
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    Daily
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  ສະແດງຍອດຊຳລະເງິນ ແລະ ຈຳນວນທຸລະກຳແຕ່ລະວັນ ໃນຊ່ວງວັນທີ່ກຳນົດ
                </p>
              </div>
            </div>

            {/* Chart Type Toggle & Data Table Toggle */}
            <div className="flex items-center gap-2 self-start md:self-center">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
                <button
                  type="button"
                  onClick={() => setDayChartType("bar")}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    dayChartType === "bar"
                      ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>ແທ່ງ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDayChartType("line")}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    dayChartType === "line"
                      ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  <LineChartIcon className="w-3.5 h-3.5" />
                  <span>ເສັ້ນ</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowDayTable(!showDayTable)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  showDayTable
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/60 dark:border-slate-700"
                }`}
                title="ເບິ່ງຕາຕະລາງຂໍ້ມູນ"
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ຕາຕະລາງ</span>
              </button>
            </div>
          </div>

          {/* Date Range Controls & Quick Presets */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/60">
            {/* Quick Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-400 mr-1">
                ຊ່ວງວັນ:
              </span>
              <button
                type="button"
                onClick={() => handleQuickDate("7d")}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                  dayActiveQuick === "7d"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                7 ວັນຜ່ານມາ
              </button>
              <button
                type="button"
                onClick={() => handleQuickDate("15d")}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                  dayActiveQuick === "15d"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                15 ວັນຜ່ານມາ
              </button>
              <button
                type="button"
                onClick={() => handleQuickDate("30d")}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                  dayActiveQuick === "30d"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                30 ວັນຜ່ານມາ
              </button>
              <button
                type="button"
                onClick={() => handleQuickDate("thisMonth")}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                  dayActiveQuick === "thisMonth"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                ເດືອນນີ້
              </button>
            </div>

            {/* Custom Date Pickers */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900/50 px-2.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  ຈາກ:
                </span>
                <input
                  type="date"
                  value={dayFrom}
                  onChange={(e) => {
                    setDayFrom(e.target.value);
                    setDayActiveQuick("custom");
                  }}
                  className="bg-transparent text-xs font-semibold outline-none text-slate-800 dark:text-slate-100 cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900/50 px-2.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  ຫາ:
                </span>
                <input
                  type="date"
                  value={dayTo}
                  onChange={(e) => {
                    setDayTo(e.target.value);
                    setDayActiveQuick("custom");
                  }}
                  className="bg-transparent text-xs font-semibold outline-none text-slate-800 dark:text-slate-100 cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  if (dayFrom && dayTo && moment(dayFrom).isAfter(dayTo)) {
                    toast.warning(
                      "ວັນທີເລີ່ມຕົ້ນ ບໍ່ສາມາດຫຼາຍກວ່າ ວັນທີສິ້ນສຸດໄດ້",
                    );
                    return;
                  }
                  fetchDayChart();
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
              >
                ຄົ້ນຫາ
              </button>
            </div>
          </div>
        </div>

        {/* Chart Content Area */}
        <div className="p-5 sm:p-6">
          {loadingDay ? (
            <div className="h-[320px] flex items-center justify-center">
              <div className="flex flex-col items-center gap-2">
                <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                <span className="text-xs font-semibold text-slate-400">
                  ກຳລັງໂຫຼດຂໍ້ມູນສະຖິຕິລາຍວັນ...
                </span>
              </div>
            </div>
          ) : dayLabels.length === 0 ? (
            <div className="h-[320px] flex items-center justify-center text-slate-400 text-sm">
              ບໍ່ພົບຂໍ້ມູນການຊຳລະເງິນໃນຊ່ວງວັນທີ່ເລືອກ
            </div>
          ) : (
            <div className="h-[340px] sm:h-[380px] w-full">
              {dayChartType === "bar" ? (
                <Bar
                  data={dayChartData as any}
                  options={dayChartOptions as any}
                />
              ) : (
                <Line
                  data={dayChartData as any}
                  options={dayChartOptions as any}
                />
              )}
            </div>
          )}

          {/* Toggleable Breakdown Table for Daily Data */}
          {showDayTable && dayData?.dailySummary && (
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  ຕາຕະລາງລາຍລະອຽດແຕ່ລະວັນ ({dayData.dailySummary.length} ວັນ)
                </h3>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-500 font-bold border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4 text-center w-12">#</th>
                      <th className="py-2.5 px-4">ວັນທີ</th>
                      <th className="py-2.5 px-4 text-center">ຈຳນວນທຸລະກຳ</th>
                      <th className="py-2.5 px-4 text-right">
                        ຍອດຊຳລະລວມ (ກີບ)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                    {dayData.dailySummary.map((item, idx) => {
                      return (
                        <tr
                          key={item.date}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-2.5 px-4 text-center text-slate-400 font-mono">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">
                            {item.displayDate}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold">
                              {item.transactionCount.toLocaleString()}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                            {formatMoney(item.totalAmount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* CHART 2: MONTHLY PAYMENT CHART (ສະຖິຕິການຊຳລະເງິນລາຍເດືອນ) */}
      {/* ============================================================== */}
      <div
        className="rounded-3xl border shadow-sm overflow-hidden transition-all duration-300"
        style={{
          background: "rgb(var(--card))",
          borderColor: "rgb(var(--border))",
        }}
      >
        {/* Card Header & Controls */}
        <div
          className="p-5 sm:p-6 border-b flex flex-col gap-4"
          style={{ borderColor: "rgb(var(--border))" }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-500/20">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    className="text-lg sm:text-xl font-bold tracking-tight"
                    style={{ color: "rgb(var(--text-primary))" }}
                  >
                    ສະຖິຕິການຊຳລະເງິນລາຍເດືອນ
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                    Monthly
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  ສະແດງພາບລວມຍອດຊຳລະເງິນທັງໝົດ 12 ເດືອນ ຂອງປີ {selectedYear}
                </p>
              </div>
            </div>

            {/* Controls: Year Selector, Chart Type Toggle, Data Table Toggle */}
            <div className="flex items-center gap-2.5 flex-wrap self-start md:self-center">
              {/* Year Dropdown */}
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900/60 px-3 py-1.5 rounded-2xl border border-slate-200/70 dark:border-slate-800">
                <CalendarRange className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  ປີ:
                </span>
                <div className="relative inline-flex items-center">
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className="pl-2 pr-6 py-0.5 rounded-xl text-xs font-bold outline-none cursor-pointer bg-transparent text-indigo-600 dark:text-indigo-400 appearance-none"
                  >
                    {yearsList.map((y) => (
                      <option
                        key={y}
                        value={y}
                        className="text-slate-800 dark:text-slate-200 dark:bg-slate-900"
                      >
                        {y}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-0" />
                </div>
              </div>

              {/* Chart Type Toggle */}
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
                <button
                  type="button"
                  onClick={() => setMonthChartType("bar")}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    monthChartType === "bar"
                      ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>ແທ່ງ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMonthChartType("line")}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    monthChartType === "line"
                      ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  <LineChartIcon className="w-3.5 h-3.5" />
                  <span>ເສັ້ນ</span>
                </button>
              </div>

              {/* Table Toggle */}
              <button
                type="button"
                onClick={() => setShowMonthTable(!showMonthTable)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  showMonthTable
                    ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/60 dark:border-slate-700"
                }`}
                title="ເບິ່ງຕາຕະລາງຂໍ້ມູນ"
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ຕາຕະລາງ</span>
              </button>
            </div>
          </div>
        </div>

        {/* Chart Content Area */}
        <div className="p-5 sm:p-6">
          {loadingMonth ? (
            <div className="h-[320px] flex items-center justify-center">
              <div className="flex flex-col items-center gap-2">
                <div className="w-8 h-8 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                <span className="text-xs font-semibold text-slate-400">
                  ກຳລັງໂຫຼດຂໍ້ມູນສະຖິຕິລາຍເດືອນ...
                </span>
              </div>
            </div>
          ) : monthLabels.length === 0 ? (
            <div className="h-[320px] flex items-center justify-center text-slate-400 text-sm">
              ບໍ່ພົບຂໍ້ມູນການຊຳລະເງິນໃນປີ {selectedYear}
            </div>
          ) : (
            <div className="h-[340px] sm:h-[380px] w-full">
              {monthChartType === "bar" ? (
                <Bar
                  data={monthChartData as any}
                  options={monthChartOptions as any}
                />
              ) : (
                <Line
                  data={monthChartData as any}
                  options={monthChartOptions as any}
                />
              )}
            </div>
          )}

          {/* Toggleable Breakdown Table for Monthly Data */}
          {showMonthTable && monthData?.monthlySummary && (
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  ຕາຕະລາງລາຍລະອຽດ 12 ເດືອນ (ປີ {selectedYear})
                </h3>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-500 font-bold border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4 text-center w-12">#</th>
                      <th className="py-2.5 px-4">ເດືອນ</th>
                      <th className="py-2.5 px-4 text-center">ຈຳນວນທຸລະກຳ</th>
                      <th className="py-2.5 px-4 text-right">
                        ຍອດຊຳລະລວມ (ກີບ)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                    {monthData.monthlySummary.map((item) => {
                      const isPeak =
                        peakMonth &&
                        peakMonth.month === item.month &&
                        item.totalAmount > 0;
                      return (
                        <tr
                          key={item.month}
                          className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                            isPeak
                              ? "bg-amber-500/5 dark:bg-amber-500/10 font-bold"
                              : ""
                          }`}
                        >
                          <td className="py-2.5 px-4 text-center text-slate-400 font-mono">
                            {item.month}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <span>{item.monthName}</span>
                            {isPeak && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-600 dark:text-amber-400">
                                ສູງສຸດ
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span className="px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold">
                              {item.transactionCount.toLocaleString()}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-indigo-600 dark:text-indigo-400">
                            {formatMoney(item.totalAmount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PaymentDashboard;

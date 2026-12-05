"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { ChartOptions } from "chart.js";
import { Line, Bar } from "react-chartjs-2";
import { useTheme } from "next-themes";
import moment from "moment";
import {
  Calendar,
  BarChart3,
  LineChart as LineChartIcon,
  Table as TableIcon,
} from "lucide-react";
import { toast } from "react-toastify";
import { DayChartPaymentResponse } from "@/schemas/payment";
import {
  formatMoney,
  formatCompactKip,
  getChartAxisColors,
} from "./chartUtils";

export type DayQuickMode = "7d" | "15d" | "30d" | "thisMonth" | "custom";

interface DailyPaymentChartProps {
  data: DayChartPaymentResponse | null;
  loading: boolean;
  dayFrom: string;
  dayTo: string;
  activeQuick: DayQuickMode;
  onChangeDayFrom: (value: string) => void;
  onChangeDayTo: (value: string) => void;
  onQuickDate: (mode: "7d" | "15d" | "30d" | "thisMonth") => void;
}

export const DailyPaymentChart = React.memo(function DailyPaymentChart({
  data,
  loading,
  dayFrom,
  dayTo,
  activeQuick,
  onChangeDayFrom,
  onChangeDayTo,
  onQuickDate,
}: DailyPaymentChartProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const [chartType, setChartType] = useState<"bar" | "line">("bar");
  const [showTable, setShowTable] = useState<boolean>(false);

  const dataRef = useRef<DayChartPaymentResponse | null>(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const { gridColor, tickColor } = getChartAxisColors(isDark);

  const labels = useMemo(() => {
    if (!data?.dailySummary) return [];
    return data.dailySummary.map((item) => item.displayDate || item.date);
  }, [data]);

  const amounts = useMemo(() => {
    if (!data?.dailySummary) return [];
    return data.dailySummary.map((item) => item.totalAmount || 0);
  }, [data]);

  const chartOptions: ChartOptions<"bar" | "line"> = useMemo(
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
              const item = dataRef.current?.dailySummary[idx];
              return `📅 ວັນທີ: ${item?.displayDate || items[0]?.label || ""}`;
            },
            label: (context) => {
              const val = context.parsed.y ?? 0;
              const idx = context.dataIndex;
              const count =
                dataRef.current?.dailySummary[idx]?.transactionCount ?? 0;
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

  const chartData = useMemo(() => {
    if (chartType === "line") {
      return {
        labels,
        datasets: [
          {
            label: "ຍອດຊຳລະ (ກີບ)",
            data: amounts,
            borderColor: "rgb(16, 185, 129)",
            backgroundColor: isDark
              ? "rgba(16, 185, 129, 0.18)"
              : "rgba(16, 185, 129, 0.12)",
            borderWidth: 2.5,
            pointBackgroundColor: "rgb(16, 185, 129)",
            pointBorderColor: isDark ? "#0f172a" : "#ffffff",
            pointBorderWidth: 2,
            pointRadius: labels.length > 20 ? 3 : 4.5,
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
      labels,
      datasets: [
        {
          label: "ຍອດຊຳລະ (ກີບ)",
          data: amounts,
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
  }, [chartType, labels, amounts, isDark]);

  return (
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
                onClick={() => setChartType("bar")}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  chartType === "bar"
                    ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>ແທ່ງ</span>
              </button>
              <button
                type="button"
                onClick={() => setChartType("line")}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  chartType === "line"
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
              onClick={() => setShowTable((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                showTable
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
              onClick={() => onQuickDate("7d")}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                activeQuick === "7d"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              7 ວັນຜ່ານມາ
            </button>
            <button
              type="button"
              onClick={() => onQuickDate("15d")}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                activeQuick === "15d"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              15 ວັນຜ່ານມາ
            </button>
            <button
              type="button"
              onClick={() => onQuickDate("30d")}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                activeQuick === "30d"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              30 ວັນຜ່ານມາ
            </button>
            <button
              type="button"
              onClick={() => onQuickDate("thisMonth")}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                activeQuick === "thisMonth"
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
                  const val = e.target.value;
                  if (!val) return;
                  if (dayTo && moment(val).isAfter(dayTo)) {
                    toast.warning(
                      "ວັນທີເລີ່ມຕົ້ນ ບໍ່ສາມາດຫຼາຍກວ່າ ວັນທີສິ້ນສຸດໄດ້",
                    );
                    return;
                  }
                  onChangeDayFrom(val);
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
                  const val = e.target.value;
                  if (!val) return;
                  if (dayFrom && moment(dayFrom).isAfter(val)) {
                    toast.warning(
                      "ວັນທີເລີ່ມຕົ້ນ ບໍ່ສາມາດຫຼາຍກວ່າ ວັນທີສິ້ນສຸດໄດ້",
                    );
                    return;
                  }
                  onChangeDayTo(val);
                }}
                className="bg-transparent text-xs font-semibold outline-none text-slate-800 dark:text-slate-100 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Chart Content Area */}
      <div className="p-5 sm:p-6">
        {loading ? (
          <div className="h-[320px] flex items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs font-semibold text-slate-400">
                ກຳລັງໂຫຼດຂໍ້ມູນສະຖິຕິລາຍວັນ...
              </span>
            </div>
          </div>
        ) : labels.length === 0 ? (
          <div className="h-[320px] flex items-center justify-center text-slate-400 text-sm">
            ບໍ່ພົບຂໍ້ມູນການຊຳລະເງິນໃນຊ່ວງວັນທີ່ເລືອກ
          </div>
        ) : (
          <div className="h-[340px] sm:h-[380px] w-full">
            {chartType === "bar" ? (
              <Bar data={chartData as any} options={chartOptions as any} />
            ) : (
              <Line data={chartData as any} options={chartOptions as any} />
            )}
          </div>
        )}

        {/* Toggleable Breakdown Table for Daily Data */}
        {showTable && data?.dailySummary && (
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                ຕາຕະລາງລາຍລະອຽດແຕ່ລະວັນ ({data.dailySummary.length} ວັນ)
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
                  {data.dailySummary.map((item, idx) => (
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
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

export default DailyPaymentChart;

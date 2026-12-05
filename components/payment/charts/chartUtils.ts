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
} from "chart.js";
import moment from "moment";

// Register Chart.js modules once for all payment charts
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

export const formatMoney = (
  val: number | string | null | undefined,
): string => {
  if (val === null || val === undefined || val === "") return "0";
  const num = typeof val === "string" ? parseFloat(val.replace(/,/g, "")) : val;
  return isNaN(num) ? "0" : Math.round(num).toLocaleString("en-US");
};

export const formatCompactKip = (val: number): string => {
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

export const formatDisplayDate = (
  dateStr: string | null | undefined,
  format = "DD/MM/YYYY",
): string => {
  if (!dateStr) return "-";
  const m = moment(dateStr, "YYYY-MM-DD", true);
  return m.isValid() ? m.format(format) : "-";
};

export const getChartAxisColors = (isDark: boolean) => ({
  gridColor: isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(100, 116, 139, 0.08)",
  tickColor: isDark
    ? "rgba(148, 163, 184, 0.75)"
    : "rgba(100, 116, 139, 0.75)",
});

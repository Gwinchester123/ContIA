import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppSettings } from "../context/AppSettingsContext";

export default function OverviewChart({ data, formatCompactCurrency, formatCurrency, t }) {
  const { theme } = useAppSettings();
  const darkMode = theme === "dark";
  const chartGreen = darkMode ? "#87c79e" : "#2f715d";
  const chartFill = darkMode ? "#87c79e" : "#6fa88e";
  const chartGrid = darkMode ? "#3a3a3a" : "#edf0ed";
  const chartText = darkMode ? "#a8a8a8" : "#858b86";

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={data}
        margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
      >
        <defs>
          <linearGradient id="faturamentoGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={chartFill} stopOpacity={darkMode ? 0.16 : 0.35} />
            <stop offset="100%" stopColor={chartFill} stopOpacity={0.03} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={chartGrid} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="dia"
          axisLine={false}
          tickLine={false}
          tick={{ fill: chartText, fontSize: 12 }}
          dy={8}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: chartText, fontSize: 12 }}
          tickFormatter={formatCompactCurrency}
        />
        <Tooltip
          formatter={(valor) => [formatCurrency(valor), t("Faturamento acumulado")]}
          labelFormatter={(dia) => t("Dia {dia}", { dia })}
          contentStyle={{
            border: `1px solid ${darkMode ? "#3a3a3a" : "#e9ece8"}`,
            borderRadius: 8,
            background: darkMode ? "#292929" : "#fff",
            color: darkMode ? "#ededed" : "#252a27",
            boxShadow: darkMode ? "0 4px 14px rgba(0, 0, 0, 0.28)" : "0 4px 14px rgba(24, 60, 50, 0.08)",
            fontSize: 12,
          }}
        />
        <Area
          type="monotone"
          dataKey="faturamento"
          stroke={chartGreen}
          strokeWidth={2.5}
          fill="url(#faturamentoGradient)"
          activeDot={{ r: 5, fill: chartGreen, stroke: darkMode ? "#ededed" : "#fff", strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

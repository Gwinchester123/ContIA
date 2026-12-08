import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function OverviewChart({ data, formatCompactCurrency, formatCurrency, t }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={data}
        margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
      >
        <defs>
          <linearGradient id="faturamentoGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6fa88e" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#6fa88e" stopOpacity={0.03} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#edf0ed" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="dia"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#858b86", fontSize: 12 }}
          dy={8}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#858b86", fontSize: 12 }}
          tickFormatter={formatCompactCurrency}
        />
        <Tooltip
          formatter={(valor) => [formatCurrency(valor), t("Faturamento acumulado")]}
          labelFormatter={(dia) => t("Dia {dia}", { dia })}
          contentStyle={{
            border: "1px solid #e9ece8",
            borderRadius: 8,
            boxShadow: "0 4px 14px rgba(24, 60, 50, 0.08)",
            fontSize: 12,
          }}
        />
        <Area
          type="monotone"
          dataKey="faturamento"
          stroke="#2f715d"
          strokeWidth={2.5}
          fill="url(#faturamentoGradient)"
          activeDot={{ r: 5, fill: "#183c32", stroke: "#fff", strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

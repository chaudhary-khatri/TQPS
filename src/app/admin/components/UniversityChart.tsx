import React from "react";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface UniversityDistributionChartProps {
  data: Record<string, number>;
}

export const UniversityDistributionChart = ({
  data,
}: UniversityDistributionChartProps) => {
  const chartData = Object.entries(data).map(([name, value]) => ({ name, value }));
  const COLORS = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

  return (
    <div className="bg-white p-6 rounded-lg shadow hover:shadow-lg transition-shadow duration-200 border border-gray-100">
      <h3 className="text-lg font-semibold mb-4 text-[#1a365d]">University Distribution</h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            outerRadius={80}
            fill="#1a365d"
            dataKey="value"
            // Fixed TypeScript Error by providing a fallback for percent
            label={({ name, percent }) => 
              `${name} (${((percent || 0) * 100).toFixed(0)}%)`
            }
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ backgroundColor: '#fff', borderRadius: '6px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}
            itemStyle={{ color: '#1a365d' }}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
// app/admin/components/UploadChart.tsx
import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface UploadChartProps {
  data: { month: string; count: number }[];
}

export const UploadChart = ({ data }: UploadChartProps) => (
  <div className="bg-white p-6 rounded-lg shadow hover:shadow-lg transition-shadow duration-200 border border-gray-100">
    <h3 className="text-lg font-semibold mb-4 text-[#1a365d]">Monthly Uploads</h3>
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis dataKey="month" stroke="#888" />
        <YAxis stroke="#888" />
        <Tooltip
          contentStyle={{ backgroundColor: '#fff', borderRadius: '6px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}
          itemStyle={{ color: '#1a365d' }}
        />
        <Legend />
        <Bar dataKey="count" fill="#4f46e5" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  </div>
);
'use client';

import React from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";

interface StatsCardProps {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  color?: "blue" | "green" | "purple" | "red" | "indigo" | "amber" | "rose" | "orange";
  delay?: number;
  // --- New Props ---
  trend?: {
    value: number; // e.g., 12.5
    isPositive: boolean; // true for green, false for red
    label?: string; // e.g., "vs last month"
  };
  isLoading?: boolean;
  onClick?: () => void;
  className?: string;
}

export const StatsCard = ({
  icon,
  title,
  value,
  color = "blue",
  delay = 0,
  trend,
  isLoading = false,
  onClick,
  className = ""
}: StatsCardProps) => {
  
  // Expanded Color Palette
  const colorClasses = {
    blue:   { bg: "bg-blue-50", text: "text-blue-600", border: "border-blue-100", ring: "group-hover:ring-blue-100" },
    green:  { bg: "bg-emerald-50", text: "text-emerald-600", border: "border-emerald-100", ring: "group-hover:ring-emerald-100" },
    purple: { bg: "bg-purple-50", text: "text-purple-600", border: "border-purple-100", ring: "group-hover:ring-purple-100" },
    red:    { bg: "bg-red-50", text: "text-red-600", border: "border-red-100", ring: "group-hover:ring-red-100" },
    rose:   { bg: "bg-rose-50", text: "text-rose-600", border: "border-rose-100", ring: "group-hover:ring-rose-100" },
    indigo: { bg: "bg-indigo-50", text: "text-indigo-600", border: "border-indigo-100", ring: "group-hover:ring-indigo-100" },
    amber:  { bg: "bg-amber-50", text: "text-amber-600", border: "border-amber-100", ring: "group-hover:ring-amber-100" },
    orange: { bg: "bg-orange-50", text: "text-orange-600", border: "border-orange-100", ring: "group-hover:ring-orange-100" },
  };

  const activeColor = colorClasses[color] || colorClasses.blue;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
      onClick={onClick}
      className={`
        relative overflow-hidden
        bg-white/70 backdrop-blur-xl 
        border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
        rounded-3xl p-6
        hover:shadow-[0_15px_30px_rgb(0,0,0,0.08)] hover:-translate-y-1 transition-all duration-300 group
        ${onClick ? "cursor-pointer" : ""}
        ${className}
      `}
    >
      {/* Decorative Gradient Background Blob */}
      <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full ${activeColor.bg} opacity-50 blur-2xl transition-opacity group-hover:opacity-80`} />

      <div className="relative flex items-start justify-between">
        <div>
          {/* Title with Skeleton */}
          {isLoading ? (
            <div className="h-4 w-24 bg-slate-200 rounded animate-pulse mb-2" />
          ) : (
            <p className="text-slate-500 text-sm font-bold uppercase tracking-wider mb-1">{title}</p>
          )}

          {/* Value with Skeleton */}
          {isLoading ? (
            <div className="h-8 w-32 bg-slate-200 rounded animate-pulse" />
          ) : (
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-bold text-slate-900 tracking-tight">{value}</h3>
            </div>
          )}

          {/* Trend Indicator */}
          {!isLoading && trend && (
            <div className="flex items-center gap-2 mt-2">
              <div 
                className={`
                  flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold
                  ${trend.isPositive ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}
                `}
              >
                {trend.isPositive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                {Math.abs(trend.value)}%
              </div>
              {trend.label && (
                <span className="text-xs text-slate-400 font-medium">{trend.label}</span>
              )}
            </div>
          )}
        </div>

        {/* Icon Container - Fixed TypeScript Error here */}
        <div 
          className={`
            p-3.5 rounded-2xl ${activeColor.bg} ${activeColor.text} 
            ring-1 ring-inset ${activeColor.border} 
            group-hover:scale-110 transition-transform duration-300 shadow-sm
            ${activeColor.ring}
            flex items-center justify-center
          `}
        >
           {React.isValidElement(icon) 
            ? React.cloneElement(icon as React.ReactElement<{ size?: number }>, { size: 24 }) 
            : icon}
        </div>
      </div>
    </motion.div>
  );
};
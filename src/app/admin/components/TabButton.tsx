'use client';

import React from "react";
import { motion } from "framer-motion";

interface TabButtonProps {
  name: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
  notificationCount?: number;
  layoutId?: string; // Optional: Enables sliding background effect
}

export const TabButton = ({
  name,
  icon,
  active,
  onClick,
  notificationCount,
  layoutId = "active-tab-bg" // Default ID for shared layout animations
}: TabButtonProps) => {
  return (
    <button
      onClick={onClick}
      type="button"
      className="relative px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      aria-current={active ? "page" : undefined}
    >
      {/* Animated Active Background */}
      {active && (
        <motion.div
          layoutId={layoutId}
          className="absolute inset-0 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-200 z-0"
          initial={false}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        />
      )}

      {/* Content Layer */}
      <div className={`relative z-10 flex items-center gap-2.5 ${active ? "text-white" : "text-slate-500 hover:text-slate-800"}`}>
        {/* Icon */}
        <span className="relative flex items-center justify-center">
          {React.isValidElement(icon) 
            ? React.cloneElement(icon as React.ReactElement<{ size?: number; className?: string }>, { 
                size: 18, 
                className: `transition-transform duration-300 ${active ? "scale-110" : "group-hover:scale-110"}` 
              }) 
            : icon}
        </span>
        
        {/* Label */}
        <span>{name}</span>

        {/* Notification Badge */}
        {notificationCount !== undefined && notificationCount > 0 && (
          <span 
            className={`
              flex items-center justify-center min-w-[20px] h-5 px-1.5 
              text-[10px] font-bold rounded-full border border-white/20
              ${active 
                ? "bg-white text-indigo-600" 
                : "bg-rose-500 text-white shadow-sm"
              }
            `}
          >
            {notificationCount > 99 ? "99+" : notificationCount}
          </span>
        )}
      </div>
    </button>
  );
};
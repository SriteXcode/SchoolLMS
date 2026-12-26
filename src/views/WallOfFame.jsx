'use client';

import React from 'react';
import { FaTrophy, FaStar, FaMedal } from 'react-icons/fa';
import { DashboardPanel } from '@/components/DashboardWidgets';

const WallOfFame = () => {
  const honors = [
    {
      name: 'John Doe',
      achievement: 'Highest Scorer in Mathematics',
      year: '2025',
      accent: 'border-t-4 border-t-[#F2A900]',
      icon: <FaTrophy className="text-[#F2A900]" />,
    },
    {
      name: 'Jane Smith',
      achievement: 'Best Athlete of the Year',
      year: '2025',
      accent: 'border-t-4 border-t-[#26BFA3]',
      icon: <FaMedal className="text-[#26BFA3]" />,
    },
    {
      name: 'Sam Wilson',
      achievement: 'Art Excellence Award',
      year: '2024',
      accent: 'border-t-4 border-t-[#1A6EC4]',
      icon: <FaStar className="text-[#1A6EC4]" />,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] p-4 md:p-6">
      <div className="max-w-6xl mx-auto">
        <DashboardPanel
          title="Wall of Fame — Student Honors"
          rightSlot={
            <span className="text-[11.5px] font-medium text-slate-500">
              Roll of Excellence
            </span>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {honors.map((honor, index) => (
              <div
                key={index}
                className={`bg-white p-6 rounded-md border border-slate-200 shadow-xs hover:shadow-md transition text-center flex flex-col items-center ${honor.accent}`}
              >
                <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-2xl mb-3">
                  {honor.icon}
                </div>
                <h3 className="text-[16px] font-semibold text-slate-800">{honor.name}</h3>
                <p className="text-[13px] font-medium text-[#1A6EC4] mt-1">
                  {honor.achievement}
                </p>
                <span className="mt-3 text-[11px] font-medium px-2.5 py-0.5 rounded bg-slate-100 text-slate-600">
                  Class of {honor.year}
                </span>
              </div>
            ))}
          </div>
        </DashboardPanel>
      </div>
    </div>
  );
};

export default WallOfFame;

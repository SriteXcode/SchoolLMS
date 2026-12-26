'use client';

import React from 'react';
import { FaAward, FaCertificate, FaGlobe } from 'react-icons/fa';
import { DashboardPanel } from '@/components/DashboardWidgets';

const Achievements = () => {
  const achievements = [
    {
      title: 'Inter-School Science Fair',
      desc: 'First place in the regional science exhibition.',
      date: 'March 2025',
      icon: <FaAward size={18} />,
    },
    {
      title: 'National Level Debate',
      desc: 'Runner up in the national debating championship.',
      date: 'January 2025',
      icon: <FaCertificate size={18} />,
    },
    {
      title: 'Green Campus Award',
      desc: 'Recognized for our environmental sustainability efforts.',
      date: 'December 2024',
      icon: <FaGlobe size={18} />,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] p-4 md:p-6">
      <div className="max-w-5xl mx-auto">
        <DashboardPanel title="Institutional Achievements">
          <div className="divide-y divide-slate-200 border border-slate-200 rounded">
            {achievements.map((item, index) => (
              <div
                key={index}
                className="p-4 bg-white hover:bg-slate-50/80 transition flex items-start justify-between gap-4 text-left"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded bg-[#F0F7FF] text-[#1A6EC4] flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div>
                    <h3 className="text-[14.5px] font-semibold text-slate-800">
                      {item.title}
                    </h3>
                    <p className="text-[13px] text-slate-600 mt-0.5">{item.desc}</p>
                  </div>
                </div>
                <span className="text-[11.5px] font-medium px-2.5 py-0.5 rounded bg-amber-50 text-[#9A6700] shrink-0">
                  {item.date}
                </span>
              </div>
            ))}
          </div>
        </DashboardPanel>
      </div>
    </div>
  );
};

export default Achievements;

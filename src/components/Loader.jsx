'use client';

import React from 'react';

const Loader = ({ fullScreen = false, text = 'Loading...' }) => {
  const content = (
    <div className="flex flex-col items-center justify-center gap-3.5">
      <div className="relative w-11 h-11 flex items-center justify-center">
        <div className="w-11 h-11 rounded-full border-[3px] border-slate-200 border-t-[#1A6EC4] border-r-[#F2A900] animate-spin" />
        <div className="w-2.5 h-2.5 rounded-full bg-[#0A4A8F] absolute animate-pulse" />
      </div>
      <p className="text-[11.5px] font-semibold text-[#0A4A8F] uppercase tracking-wider animate-pulse">
        {text}
      </p>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 bg-[#F2F5F8]/85 backdrop-blur-xs z-[9999] flex items-center justify-center">
        <div className="bg-white px-7 py-6 rounded-md border border-slate-200 shadow-sm">
          {content}
        </div>
      </div>
    );
  }

  return <div className="w-full py-16 flex items-center justify-center">{content}</div>;
};

export default Loader;

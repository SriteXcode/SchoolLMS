'use client';

import React, { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { getCachedSchoolConfig } from '@/utils/documentPrint';

export default function SplashScreen() {
  const [phase, setPhase] = useState('visible'); // 'visible' | 'fading' | 'gone'
  const [schoolName, setSchoolName] = useState('EduManage Pro');
  const [schoolLogo, setSchoolLogo] = useState('');

  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem('edumanage_splash_seen') === '1';
      if (!seen) {
        window.sessionStorage.setItem('edumanage_splash_seen', '1');
      }
    } catch {
      seen = false;
    }

    if (seen) {
      setPhase('gone');
      return;
    }

    let mounted = true;
    getCachedSchoolConfig().then((cfg) => {
      if (!mounted || !cfg) return;
      if (cfg.name || cfg.schoolName) setSchoolName(cfg.name || cfg.schoolName);
      if (cfg.logo) setSchoolLogo(cfg.logo);
    });

    const fadeTimer = setTimeout(() => setPhase('fading'), 550);
    const doneTimer = setTimeout(() => setPhase('gone'), 850);

    return () => {
      mounted = false;
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'gone') return null;

  return (
    <div
      role="status"
      aria-label="Loading application"
      onClick={() => setPhase('gone')}
      className={`fixed inset-0 z-[10000] bg-gradient-to-br from-[#062C56] via-[#0A4A8F] to-[#1A6EC4] flex flex-col items-center justify-center p-6 text-white select-none transition-opacity duration-300 ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center text-center max-w-sm">
        <div className="relative mb-5">
          <div className="w-20 h-20 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-xs flex items-center justify-center shadow-xl">
            {schoolLogo ? (
              <img
                src={schoolLogo}
                alt={schoolName}
                className="w-14 h-14 rounded-lg object-contain bg-white p-1"
              />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-[#F2A900] text-white flex items-center justify-center shadow-md">
                <GraduationCap size={32} />
              </div>
            )}
          </div>
          <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#26BFA3] border-2 border-[#0A4A8F] animate-ping" />
          <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#26BFA3] border-2 border-[#0A4A8F]" />
        </div>

        <span className="px-2.5 py-0.5 rounded bg-[#F2A900] text-white text-[10px] font-bold uppercase tracking-widest mb-2">
          CampusGrid Portal
        </span>
        <h1 className="text-[22px] font-bold tracking-tight text-white">{schoolName}</h1>
        <p className="text-[12px] text-white/75 mt-1">
          Academics • Attendance • Assessments • Fleet
        </p>

        <div className="w-48 h-1.5 bg-white/15 rounded-full overflow-hidden mt-6">
          <div className="h-full bg-gradient-to-r from-[#F2A900] via-[#26BFA3] to-[#F2A900] rounded-full animate-[splashBar_0.9s_ease-in-out_infinite]" />
        </div>
      </div>
    </div>
  );
}

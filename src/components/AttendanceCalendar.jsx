'use client';

import React, { useState, useEffect } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import api from '@/lib/axios';

const AttendanceCalendar = ({ studentId }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [attendance, setAttendance] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [attRes, eventRes] = await Promise.all([
          studentId ? api.get(`/attendance/student/${studentId}`) : Promise.resolve({ data: [] }),
          api.get('/events/getall')
        ]);
        setAttendance(attRes.data);
        setEvents(eventRes.data);
      } catch (error) {
        console.error("Error fetching calendar data", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [studentId]);

  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const renderDays = () => {
    const days = [];
    // Empty slots for previous month days
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(
        <div 
          key={`empty-${i}`} 
          className="h-10 md:h-14 bg-gray-50 border border-gray-100"
        ></div>
      );
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
      const dateStr = dateObj.toDateString();
      
      // Check Attendance
      const attRecord = attendance.find(a => new Date(a.date).toDateString() === dateStr);
      
      // Check Events/Holidays
      const dayEvents = events.filter(e => new Date(e.date).toDateString() === dateStr);
      const isHoliday = dayEvents.some(e => e.type === 'Holiday');
      const hasEvent = dayEvents.some(e => e.type === 'Event' || e.type === 'Celebration' || e.type === 'Exam');

      let bgColor = 'bg-white';
      let textColor = 'text-gray-700';
      let statusText = '';

      if (isHoliday) {
          bgColor = 'bg-slate-400';
          textColor = 'text-white';
          statusText = 'Holiday';
      } else if (hasEvent) {
          bgColor = 'bg-[#1A6EC4]';
          textColor = 'text-white';
          statusText = 'Event';
      } else if (attRecord) {
          if (attRecord.status === 'Present') {
              bgColor = 'bg-[#26BFA3]';
              textColor = 'text-white';
              statusText = 'Present';
          } else {
              bgColor = 'bg-rose-500';
              textColor = 'text-white';
              statusText = 'Absent';
          }
      }

      const isToday = new Date().toDateString() === dateStr;

      days.push(
        <div 
          key={day} 
          className={`h-10 md:h-16 border border-slate-200/70 p-0.5 md:p-1 relative flex flex-col items-center justify-center transition ${bgColor} ${isToday ? 'ring-2 ring-[#0A4A8F] ring-inset' : ''}`}
        >
          <span className={`text-xs md:text-sm font-bold ${textColor}`}>{day}</span>
          {statusText && (
              <span className={`text-[6px] md:text-[8px] uppercase font-bold opacity-90 leading-tight ${textColor} text-center`}>
                  {statusText}
              </span>
          )}
        </div>
      );
    }
    return days;
  };

  return (
    <div className="bg-white rounded-md overflow-hidden border border-slate-200">
      <div className="px-4 py-3 bg-[#F2F5F8] border-b border-slate-200 flex justify-between items-center">
        <button type="button" onClick={handlePrevMonth} className="p-2 hover:bg-white rounded-md text-[#0A4A8F] border border-transparent hover:border-slate-200 transition cursor-pointer"><FaChevronLeft size={12} /></button>
        <h3 className="font-bold text-sm text-slate-800">
            {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
            {loading && <span className="ml-2 text-[10px] font-semibold text-[#1A6EC4]">Syncing...</span>}
        </h3>
        <button type="button" onClick={handleNextMonth} className="p-2 hover:bg-white rounded-md text-[#0A4A8F] border border-transparent hover:border-slate-200 transition cursor-pointer"><FaChevronRight size={12} /></button>
      </div>
      
      <div className="grid grid-cols-7 bg-[#0A4A8F] text-white text-[10px] md:text-xs font-bold text-center py-2">
        {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(d => <div key={d}>{d}</div>)}
      </div>
      
      <div className="grid grid-cols-7">
        {renderDays()}
      </div>

      <div className="p-3 bg-[#F2F5F8] border-t border-slate-200 flex flex-wrap gap-4 text-[11px] font-semibold text-slate-600 justify-center">
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-[#26BFA3] rounded-xs"></div> Present</div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-rose-500 rounded-xs"></div> Absent</div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-slate-400 rounded-xs"></div> Holiday</div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-[#1A6EC4] rounded-xs"></div> Event</div>
      </div>
    </div>
  );
};

export default AttendanceCalendar;

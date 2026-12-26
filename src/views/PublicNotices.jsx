'use client';

import React, { useEffect, useState } from 'react';
import api from '@/lib/axios';
import { FaBullhorn, FaCalendarAlt } from 'react-icons/fa';
import { DashboardPanel } from '@/components/DashboardWidgets';
import Pagination, { paginateItems } from '@/components/Pagination';

const PublicNotices = () => {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('week');
  const [currentYear, setCurrentYear] = useState('');
  const [noticePage, setNoticePage] = useState(1);
  const [noticePageSize, setNoticePageSize] = useState(10);

  useEffect(() => {
    setCurrentYear(String(new Date().getFullYear()));
  }, []);

  useEffect(() => {
    setNoticePage(1);
  }, [filterType]);

  useEffect(() => {
    const fetchNotices = async () => {
      try {
        const { data } = await api.get('/notice/getall');
        setNotices(data);
      } catch (error) {
        console.error('Error fetching notices:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchNotices();
  }, []);

  const filteredNotices = notices.filter((notice) => {
    const noticeDate = new Date(notice.date);
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    if (filterType === 'week') {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      oneWeekAgo.setHours(0, 0, 0, 0);
      return noticeDate >= oneWeekAgo && noticeDate <= today;
    }
    if (filterType === 'month') {
      const oneMonthAgo = new Date();
      oneMonthAgo.setDate(oneMonthAgo.getDate() - 30);
      oneMonthAgo.setHours(0, 0, 0, 0);
      return noticeDate >= oneMonthAgo && noticeDate <= today;
    }
    if (filterType === 'year') {
      const thisYearStart = new Date(new Date().getFullYear(), 0, 1);
      return noticeDate >= thisYearStart && noticeDate <= today;
    }
    return true;
  });

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] p-4 md:p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <DashboardPanel
          title="Campus Notice Board"
          rightSlot={
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded px-2.5 py-1">
              <FaCalendarAlt className="text-[#1A6EC4]" size={12} />
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="text-[12px] font-medium text-slate-700 bg-transparent outline-none cursor-pointer"
              >
                <option value="week">Last 7 Days</option>
                <option value="month">Last 30 Days</option>
                <option value="year">
                  {currentYear ? `This Year (${currentYear})` : 'This Year'}
                </option>
                <option value="all">All Bulletins</option>
              </select>
            </div>
          }
        >
          {loading ? (
            <div className="py-12 text-center text-[13px] text-slate-400">
              Loading campus bulletins...
            </div>
          ) : filteredNotices.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <FaBullhorn size={28} className="text-slate-300 mx-auto" />
              <h3 className="text-[14.5px] font-semibold text-slate-700">
                No Bulletins Found
              </h3>
              <p className="text-[12.5px] text-slate-400">
                There are no notices posted in the selected time range.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded overflow-hidden">
              {paginateItems(filteredNotices, noticePage, noticePageSize).items.map((notice) => (
                <div
                  key={notice._id}
                  className="p-4 bg-white hover:bg-slate-50/70 transition border-l-4 border-l-[#F2A900] text-left"
                >
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-1.5">
                    <h3 className="text-[15px] font-semibold text-slate-800">
                      {notice.title}
                    </h3>
                    <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded shrink-0">
                      {new Date(notice.date).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <p className="text-[13px] text-slate-600 leading-relaxed whitespace-pre-wrap">
                    {notice.details}
                  </p>
                </div>
              ))}
              <Pagination
                totalItems={filteredNotices.length}
                currentPage={paginateItems(filteredNotices, noticePage, noticePageSize).currentPage}
                pageSize={noticePageSize}
                onPageChange={setNoticePage}
                onPageSizeChange={setNoticePageSize}
                itemLabel="bulletins"
              />
            </div>
          )}
        </DashboardPanel>
      </div>
    </div>
  );
};

export default PublicNotices;

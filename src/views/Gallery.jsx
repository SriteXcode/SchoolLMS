'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from '@/lib/routerCompat';
import { motion, AnimatePresence } from 'framer-motion';
import api from '@/lib/axios';
import { Search, X, Calendar, Tag, Maximize2 } from 'lucide-react';
import Pagination, { paginateItems } from '@/components/Pagination';

const MotionDiv = motion.div;

const Gallery = () => {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || '';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(initialCategory);
  const [selectedImg, setSelectedImg] = useState(null);
  const [galleryPage, setGalleryPage] = useState(1);
  const [galleryPageSize, setGalleryPageSize] = useState(12);

  useEffect(() => {
    setGalleryPage(1);
  }, [filter]);

  useEffect(() => {
    const fetchGallery = async () => {
      try {
        const res = await api.get('/management/gallery/all');
        setItems(res.data);
      } catch {
        // Ignore non-fatal gallery fetch issues
      } finally {
        setLoading(false);
      }
    };
    fetchGallery();
  }, []);

  const filteredItems = items.filter(
    (item) =>
      item.title.toLowerCase().includes(filter.toLowerCase()) ||
      item.category.toLowerCase().includes(filter.toLowerCase())
  );

  const allImages = filteredItems.reduce((acc, item) => {
    const itemImages = item.images.map((url) => ({
      url,
      title: item.title,
      category: item.category,
      date: item.date,
    }));
    return [...acc, ...itemImages];
  }, []);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] flex items-center justify-center text-[13px] font-semibold text-slate-400">
        Loading visual archives...
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        <section className="flex flex-col">
          {/* Pinned / Sticky Gallery Header */}
          <div className="sticky top-14 z-30 bg-gradient-to-b from-slate-50 to-slate-100/95 backdrop-blur-sm border border-slate-200/90 rounded-t-md px-4 md:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 className="text-[15.5px] font-semibold text-slate-800 tracking-tight truncate">
                School Media Gallery
              </h2>
              <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#0A4A8F]/10 text-[#0A4A8F] tabular-nums">
                {allImages.length} {allImages.length === 1 ? 'photo' : 'photos'}
              </span>
            </div>
            <div className="relative w-full sm:w-72 shrink-0">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={14}
              />
              <input
                type="text"
                placeholder="Search event or category..."
                className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] text-slate-700 focus:border-[#1A6EC4] outline-none"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              {filter && (
                <button
                  onClick={() => setFilter('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Gallery Grid Body */}
          <div className="bg-white border-x border-b border-slate-200/90 rounded-b-md shadow-xs p-4 md:p-5 flex-1">
            {allImages.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {paginateItems(allImages, galleryPage, galleryPageSize).items.map((img, index) => (
                  <div
                    key={`${img.url}-${index}`}
                    onClick={() => setSelectedImg(img)}
                    className="group relative rounded-md overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer aspect-[4/3]"
                  >
                    <img
                      src={img.url}
                      alt={img.title}
                      loading="lazy"
                      className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A4A8F]/90 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-4 flex flex-col justify-end text-left">
                      <span className="inline-flex items-center gap-1 text-[#F2A900] text-[10.5px] font-semibold uppercase mb-1">
                        <Tag size={11} /> {img.category}
                      </span>
                      <p className="text-white text-[14px] font-semibold line-clamp-1">
                        {img.title}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-white/75 mt-1">
                        <span className="flex items-center gap-1">
                          <Calendar size={11} /> {new Date(img.date).toLocaleDateString()}
                        </span>
                        <Maximize2 size={13} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-14 text-center text-slate-400 space-y-2">
                <Maximize2 size={28} className="mx-auto text-slate-300" />
                <p className="text-[13px]">No snapshots found matching your search.</p>
              </div>
            )}
          </div>
          <Pagination
            totalItems={allImages.length}
            currentPage={paginateItems(allImages, galleryPage, galleryPageSize).currentPage}
            pageSize={galleryPageSize}
            onPageChange={setGalleryPage}
            onPageSizeChange={setGalleryPageSize}
            pageSizeOptions={[12, 24, 48]}
            itemLabel="photos"
            className="rounded-b-md border-x border-b border-slate-200/90"
          />
        </section>
      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {selectedImg && (
          <MotionDiv
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-slate-900/90 backdrop-blur-sm flex justify-center modal-overlay-safe md:px-10"
            onClick={() => setSelectedImg(null)}
          >
            <button
              onClick={() => setSelectedImg(null)}
              className="absolute top-20 right-5 z-10 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <X size={20} />
            </button>
            <div
              className="max-w-4xl w-full flex flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={selectedImg.url}
                alt={selectedImg.title}
                className="max-h-[78vh] w-auto rounded-md shadow-2xl object-contain"
              />
              <div className="text-center text-white">
                <p className="text-[15px] font-semibold">{selectedImg.title}</p>
                <p className="text-[12px] text-white/70">
                  {selectedImg.category} • {new Date(selectedImg.date).toLocaleDateString()}
                </p>
              </div>
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Gallery;

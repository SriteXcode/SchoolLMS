'use client';

import { safeStorage } from '@/lib/routerCompat';
import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  Send,
  AlertCircle,
  MessageSquare,
  Bus,
  ShieldCheck,
  UserCheck,
  Info,
  MapPin,
  Link2,
  Crosshair,
  ExternalLink,
} from 'lucide-react';
import { FaUserSecret } from 'react-icons/fa';
import ImageUpload from '@/components/ImageUpload';
import MapPickerModal from '@/components/MapPickerModal';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const StudentComms = () => {
  const [teachers, setTeachers] = useState([]);
  const [buses, setBuses] = useState([]);
  const [stopName, setStopName] = useState('');
  const [selectedStop, setSelectedStop] = useState(null);
  const [showStopDropdown, setShowStopDropdown] = useState(false);
  const [locationLink, setLocationLink] = useState('');
  const [locationCoords, setLocationCoords] = useState(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [formData, setFormData] = useState({
    type: 'Problem',
    recipientId: '', // Empty = Admin
    message: '',
    isAnonymous: false,
    attachment: '',
  });
  const [loading, setLoading] = useState(false);
  const userString = safeStorage.getItem('user');
  const user = userString ? JSON.parse(userString) : {};

  useEffect(() => {
    const fetchData = async () => {
      const [teacherRes, busRes] = await Promise.allSettled([
        api.get('/teacher/getall'),
        api.get('/management/bus/all'),
      ]);
      if (teacherRes.status === 'fulfilled') {
        setTeachers(Array.isArray(teacherRes.value.data) ? teacherRes.value.data : []);
      }
      if (busRes.status === 'fulfilled') {
        setBuses(Array.isArray(busRes.value.data) ? busRes.value.data : []);
      }
    };
    fetchData();
  }, []);

  const availableStops = useMemo(() => {
    const activeBuses = buses.filter((b) => b.status === 'Active');
    const source = activeBuses.length > 0 ? activeBuses : buses;
    const list = [];
    source.forEach((bus) => {
      (bus.stops || []).forEach((st) => {
        if (st?.stopName && String(st.stopName).trim()) {
          list.push({
            stopName: String(st.stopName).trim(),
            fee: st.fee,
            busNumber: bus.busNumber,
            route: bus.route,
          });
        }
      });
    });
    return list;
  }, [buses]);

  const matchingStops = useMemo(() => {
    const query = stopName.trim().toLowerCase();
    if (query.length < 3) return [];
    return availableStops.filter((st) =>
      st.stopName.toLowerCase().includes(query)
    );
  }, [availableStops, stopName]);

  const handleUseGpsForStop = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = {
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        };
        setLocationCoords(next);
        setLocationLink(`https://www.google.com/maps?q=${next.lat},${next.lng}`);
        setLocatingGps(false);
        toast.success('Current GPS location attached!');
      },
      () => {
        setLocatingGps(false);
        toast.error('Unable to fetch GPS location. Allow permission or paste a link.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const isBus = formData.type === 'BusRequest';

    if (isBus && stopName.trim().length < 3) {
      toast.error('Please enter at least 3 characters of the stop name');
      return;
    }

    const isNewStop = isBus && !selectedStop;
    const finalMessage = isBus
      ? selectedStop
        ? `Stop: ${selectedStop.stopName} (Bus #${selectedStop.busNumber} • ${selectedStop.route} • ₹${selectedStop.fee}/mo)`
        : `Stop: ${stopName.trim()} (New Stop Request)${
            locationLink.trim() ? ` | Location: ${locationLink.trim()}` : ''
          }`
      : formData.message;

    setLoading(true);
    try {
      await api.post('/admin/comms/send-auth', {
        ...formData,
        message: finalMessage,
        recipientId: isBus ? '' : formData.recipientId,
        locationLink: isNewStop ? locationLink.trim() : '',
        locationCoords: isNewStop ? locationCoords : null,
        name: user.name,
        email: user.email,
      });
      toast.success(isBus ? 'Bus stop request sent to Admin!' : 'Message sent successfully!');
      setFormData({
        type: 'Problem',
        recipientId: '',
        message: '',
        isAnonymous: false,
        attachment: '',
      });
      setStopName('');
      setSelectedStop(null);
      setLocationLink('');
      setLocationCoords(null);
      setShowStopDropdown(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const messageTypes = [
    { id: 'Problem', label: 'Report Problem', icon: AlertCircle },
    { id: 'Feedback', label: 'Give Feedback', icon: MessageSquare },
    { id: 'BusRequest', label: 'Bus Request', icon: Bus },
  ];

  return (
    <div className="space-y-4">
      {loading && <Loader fullScreen text="Delivering Message..." />}

      {/* CampusGrid Top KPI / Quick Action Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="coral"
          title="Report a Problem"
          value="Issue Desk"
          subtitle={
            formData.type === 'Problem'
              ? 'Selected in composer'
              : 'Click to select type'
          }
          icon={AlertCircle}
          onClick={() => setFormData((prev) => ({ ...prev, type: 'Problem' }))}
        />

        <KpiGradientCard
          variant="teal"
          title="Give Feedback"
          value="Suggestions"
          subtitle={
            formData.type === 'Feedback'
              ? 'Selected in composer'
              : 'Click to share feedback'
          }
          icon={MessageSquare}
          onClick={() => setFormData((prev) => ({ ...prev, type: 'Feedback' }))}
        />

        <KpiGradientCard
          variant="royal"
          title="SUPPORT & FEEDBACK"
          description="Raise an Issue or Feedback directly with School Admin or your faculty, with optional anonymous mode."
          icon={Send}
        />

        <KpiGradientCard
          variant="amber"
          title="Bus Service"
          value={`${availableStops.length} Stops`}
          subtitle={
            formData.type === 'BusRequest'
              ? 'Selected in composer'
              : 'Click to request stop'
          }
          icon={Bus}
          onClick={() =>
            setFormData((prev) => ({
              ...prev,
              type: 'BusRequest',
              recipientId: '',
            }))
          }
        />
      </div>

      {/* Main CampusGrid 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Compose Message Panel */}
        <div className="xl:col-span-7">
          <DashboardPanel title="Raise an Issue or Feedback — Compose Message">
            <form onSubmit={handleSubmit} className="p-4 space-y-4 text-left">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Message Category
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {messageTypes.map((mt) => {
                    const Icon = mt.icon;
                    const active = formData.type === mt.id;
                    return (
                      <button
                        key={mt.id}
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            type: mt.id,
                            recipientId: mt.id === 'BusRequest' ? '' : prev.recipientId,
                          }))
                        }
                        className={`py-2 px-2.5 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          active
                            ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                            : 'bg-[#F2F5F8] text-slate-700 border-slate-200 hover:border-[#1A6EC4]'
                        }`}
                      >
                        <Icon size={13} />
                        <span className="truncate">{mt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {formData.type === 'BusRequest' && (
                <div className="relative space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Stop Name *
                    </label>
                    <span className="text-[10.5px] font-medium text-slate-400">
                      Type at least 3 characters for suggestions
                    </span>
                  </div>

                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 text-[#1A6EC4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      autoComplete="off"
                      value={stopName}
                      onFocus={() => setShowStopDropdown(true)}
                      onBlur={() => setTimeout(() => setShowStopDropdown(false), 180)}
                      onChange={(e) => {
                        setStopName(e.target.value);
                        setSelectedStop(null);
                        setShowStopDropdown(true);
                      }}
                      placeholder="Start typing stop name (e.g. Sec, Civil, Station)..."
                      className="w-full pl-8 pr-3 py-2.5 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                    />
                  </div>

                  {selectedStop && (
                    <div className="px-3 py-1.5 bg-[#E6FAF6] border border-[#99E2D4] rounded text-[11px] font-semibold text-[#0F766E] flex items-center justify-between gap-2">
                      <span>
                        Selected: <strong>{selectedStop.stopName}</strong> • Bus #
                        {selectedStop.busNumber} ({selectedStop.route})
                      </span>
                      <span>₹{selectedStop.fee}/mo</span>
                    </div>
                  )}

                  {showStopDropdown && stopName.trim().length >= 3 && (
                    <div className="absolute left-0 right-0 z-30 mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100">
                      {matchingStops.length > 0 ? (
                        matchingStops.map((st, idx) => (
                          <button
                            key={`${st.busNumber}-${st.stopName}-${idx}`}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setStopName(st.stopName);
                              setSelectedStop(st);
                              setLocationLink('');
                              setLocationCoords(null);
                              setShowStopDropdown(false);
                            }}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-[#F0F7FF] transition flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-800 truncate">
                                {st.stopName}
                              </div>
                              <div className="text-[10.5px] text-slate-500 truncate">
                                Bus #{st.busNumber} • {st.route}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-[#F0F7FF] text-[#0A4A8F] text-[10.5px] font-bold shrink-0">
                              ₹{st.fee}/mo
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="px-3.5 py-3 text-xs text-slate-500">
                          No matching stop found. You can still submit{' '}
                          <strong className="text-slate-700">&ldquo;{stopName.trim()}&rdquo;</strong>{' '}
                          as a new stop request and pin its location below.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Optional Location Pin / Link for New Stop Requests */}
                  {stopName.trim().length >= 3 && !selectedStop && (
                    <div className="mt-2 p-3 bg-[#F0F7FF] border border-[#CFE4FB] rounded-md space-y-2.5 text-left">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#0A4A8F] inline-flex items-center gap-1.5">
                          <MapPin size={12} /> New Stop Location (Optional)
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleUseGpsForStop}
                            disabled={locatingGps}
                            className="px-2.5 py-1 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <Crosshair size={11} />
                            {locatingGps ? 'Locating...' : 'Use My GPS'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowMapPicker(true)}
                            className="px-2.5 py-1 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MapPin size={11} /> Choose on Map
                          </button>
                        </div>
                      </div>

                      <div className="relative">
                        <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="url"
                          value={locationLink}
                          onChange={(e) => {
                            setLocationLink(e.target.value);
                            setLocationCoords(null);
                          }}
                          placeholder="Paste Google Maps / location link (optional)..."
                          className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4]"
                        />
                      </div>

                      {locationLink.trim() && (
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#0F766E] bg-white px-2.5 py-1.5 rounded border border-[#99E2D4]">
                          <span className="truncate font-medium">
                            {locationCoords
                              ? `Pinned: ${locationCoords.lat}, ${locationCoords.lng}`
                              : 'Location link attached'}
                          </span>
                          <a
                            href={locationLink.trim()}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#1A6EC4] hover:underline shrink-0"
                          >
                            Preview <ExternalLink size={10} />
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Recipient
                  </label>
                  {formData.type === 'BusRequest' && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                      Admin Only
                    </span>
                  )}
                </div>
                <select
                  className={`w-full px-3 py-2 border rounded-md text-xs font-semibold outline-none ${
                    formData.type === 'BusRequest'
                      ? 'bg-slate-100 border-slate-200 text-slate-600 cursor-not-allowed'
                      : 'bg-[#F2F5F8] border-slate-200 text-slate-800 focus:border-[#1A6EC4] focus:bg-white cursor-pointer'
                  }`}
                  value={formData.type === 'BusRequest' ? '' : formData.recipientId}
                  disabled={formData.type === 'BusRequest'}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      recipientId: e.target.value,
                    }))
                  }
                >
                  <option value="">
                    {formData.type === 'BusRequest'
                      ? 'School Admin (Transport / Bus Requests)'
                      : 'School Admin (General Issue)'}
                  </option>
                  {formData.type !== 'BusRequest' &&
                    teachers.map((t) => (
                      <option key={t._id} value={t.user?._id}>
                        {t.name} (Teacher)
                      </option>
                    ))}
                </select>
              </div>

              {formData.type !== 'BusRequest' && (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Message Details *
                  </label>
                  <textarea
                    required
                    rows="5"
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                    value={formData.message}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, message: e.target.value }))
                    }
                    placeholder="Describe your issue or feedback clearly..."
                  />
                </div>
              )}

              <label
                htmlFor="anon"
                className="flex items-center gap-2.5 p-3 bg-[#F2F5F8] rounded-md border border-slate-200 cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  id="anon"
                  checked={formData.isAnonymous}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      isAnonymous: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[#0A4A8F] rounded cursor-pointer"
                />
                <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                  <FaUserSecret className="text-[#0A4A8F]" />
                  Send Anonymously (hide my name in the admin dashboard)
                </span>
              </label>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Optional Visual Attachment
                </label>
                <ImageUpload
                  compact
                  label="Attach Proof / Image"
                  preview={formData.attachment}
                  onUploadSuccess={(url) =>
                    setFormData((prev) => ({ ...prev, attachment: url }))
                  }
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-xs font-semibold rounded-md transition inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Send size={13} />
                  {loading ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </form>
          </DashboardPanel>
        </div>

        {/* Guidelines & Safety Info Panel */}
        <div className="xl:col-span-5 space-y-4">
          <DashboardPanel title="Communication Guidelines">
            <div className="p-4 space-y-3 text-left">
              <div className="p-3.5 bg-[#F0F7FF] rounded-md border border-[#CFE4FB] border-l-4 border-l-[#1A6EC4]">
                <div className="flex items-center gap-2 text-[#0A4A8F] font-bold text-xs mb-1">
                  <UserCheck size={14} />
                  Feedback for Teachers
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Constructive feedback helps educators improve! Share what works well in class or highlight topics where you need additional guidance.
                </p>
              </div>

              <div className="p-3.5 bg-rose-50/70 rounded-md border border-rose-200 border-l-4 border-l-rose-500">
                <div className="flex items-center gap-2 text-rose-700 font-bold text-xs mb-1">
                  <AlertCircle size={14} />
                  Reporting Problems
                </div>
                <p className="text-xs text-rose-900/80 leading-relaxed">
                  Facing bullying, infrastructure concerns, or academic difficulties? Report directly to School Admin. Your safety and comfort are our top priority.
                </p>
              </div>

              <div className="p-3.5 bg-amber-50/70 rounded-md border border-amber-200 border-l-4 border-l-[#F2A900]">
                <div className="flex items-center gap-2 text-amber-800 font-bold text-xs mb-1">
                  <Bus size={14} />
                  Transport & Bus Requests
                </div>
                <p className="text-xs text-amber-900/80 leading-relaxed">
                  When selecting <strong>Bus Request</strong>, enter your stop name only. After typing at least 3 characters, pick from the available stops dropdown or submit a new stop request directly to School Admin.
                </p>
              </div>

              <div className="p-3 bg-[#F2F5F8] rounded-md border border-slate-200 flex items-start gap-2 text-[11.5px] text-slate-600">
                <Info size={14} className="text-[#0A4A8F] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-700">Privacy & Accountability:</strong>{' '}
                  Anonymous submissions hide your name from general dashboard views while remaining securely logged for safety compliance.
                </span>
              </div>
            </div>
          </DashboardPanel>

          <DashboardPanel title="Submission Status">
            <div className="p-4 flex items-center gap-3 text-left">
              <div className="w-10 h-10 rounded-md bg-[#E6FAF6] border border-[#99E2D4] text-[#0F766E] flex items-center justify-center shrink-0">
                <ShieldCheck size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-800">
                  Direct Portal Channel Active
                </div>
                <p className="text-[11.5px] text-slate-500 mt-0.5">
                  Messages go directly to {formData.recipientId ? 'the selected teacher' : 'School Admin Control Center'}.
                </p>
              </div>
            </div>
          </DashboardPanel>
        </div>
      </div>
      {showMapPicker && (
        <MapPickerModal
          initialCoords={locationCoords}
          stopLabel={stopName.trim()}
          onSelect={({ coords, link }) => {
            setLocationCoords(coords);
            setLocationLink(link);
            toast.success('Stop location pinned from map!');
          }}
          onClose={() => setShowMapPicker(false)}
        />
      )}
    </div>
  );
};

export default StudentComms;

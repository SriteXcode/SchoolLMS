'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, safeStorage } from '@/lib/routerCompat';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  Bus,
  Navigation,
  Play,
  Square,
  MapPin,
  CheckCircle2,
  Clock,
  Wifi,
  AlertTriangle,
  RefreshCw,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { DashboardPanel, KpiGradientCard } from '@/components/DashboardWidgets';

const toRad = (d) => (d * Math.PI) / 180;
const calcDistanceMeters = (lat1, lng1, lat2, lng2) => {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return Infinity;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const DriverDashboard = () => {
  const navigate = useNavigate();
  const [bus, setBus] = useState(null);
  const [stopTimeline, setStopTimeline] = useState([]);
  const [nextStopIndex, setNextStopIndex] = useState(0);
  const [tripType, setTripType] = useState('Pickup');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Live GPS & Wake Lock State
  const [gpsStatus, setGpsStatus] = useState('idle'); // 'idle' | 'acquiring' | 'active' | 'error'
  const [lastCoords, setLastCoords] = useState(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const watchIdRef = useRef(null);
  const wakeLockRef = useRef(null);
  const lastPingSentRef = useRef({ time: 0, lat: null, lng: null });

  const loadAssignedBus = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await axios.get('/bus-tracking/driver/bus');
      const data = res.data;
      setBus(data.bus);
      setStopTimeline(data.stopTimeline || []);
      setNextStopIndex(data.nextStopIndex ?? 0);
      if (data.bus?.liveTrip?.tripType) {
        setTripType(data.bus.liveTrip.tripType);
      }
      if (data.bus?.liveTrip?.lastPingAt) {
        setLastSyncedAt(data.bus.liveTrip.lastPingAt);
      }
    } catch (error) {
      setErrorMsg(error.response?.data?.message || 'Unable to load assigned vehicle.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssignedBus();
  }, [loadAssignedBus]);

  const releaseWakeLock = useCallback(async () => {
    try {
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    } catch {
      // Ignore wake lock release error
    } finally {
      setWakeLockActive(false);
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        setWakeLockActive(true);
        wakeLockRef.current.addEventListener('release', () => setWakeLockActive(false));
      }
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsStatus('idle');
    releaseWakeLock();
  }, [releaseWakeLock]);

  const sendPing = useCallback(
    async (coords) => {
      if (!bus?._id) return;
      const now = Date.now();
      const prev = lastPingSentRef.current;
      const movedMeters = calcDistanceMeters(prev.lat, prev.lng, coords.latitude, coords.longitude);
      if (now - prev.time < 5500 && movedMeters < 25) {
        return;
      }

      lastPingSentRef.current = {
        time: now,
        lat: coords.latitude,
        lng: coords.longitude,
      };

      const speedKmh =
        coords.speed !== null && coords.speed >= 0 ? Math.round(coords.speed * 3.6) : 0;

      try {
        const res = await axios.post('/bus-tracking/trip/ping', {
          busId: bus._id,
          lat: coords.latitude,
          lng: coords.longitude,
          speedKmh,
          heading: coords.heading || 0,
          accuracyMeters: coords.accuracy ? Math.round(coords.accuracy) : null,
        });
        if (!res.data?.ignored) {
          setStopTimeline(res.data.stopTimeline || []);
          setNextStopIndex(res.data.nextStopIndex ?? 0);
          setLastSyncedAt(new Date().toISOString());
        }
      } catch {
        // Transient network drops recover on next watchPosition tick
      }
    },
    [bus?._id]
  );

  const startGpsWatch = useCallback(() => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported on this device/browser.');
      setGpsStatus('error');
      return;
    }
    if (watchIdRef.current !== null) return;

    setGpsStatus('acquiring');
    requestWakeLock();

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsStatus('active');
        setLastCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 0),
          speedKmh:
            pos.coords.speed !== null && pos.coords.speed >= 0
              ? Math.round(pos.coords.speed * 3.6)
              : 0,
        });
        sendPing(pos.coords);
      },
      (err) => {
        setGpsStatus('error');
        if (err.code === 1) {
          toast.error('Location permission denied. Allow GPS access in browser settings.');
        }
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
  }, [requestWakeLock, sendPing]);

  // Resume GPS watcher automatically if a trip is already marked live
  useEffect(() => {
    if (bus?.liveTrip?.isLive) {
      startGpsWatch();
    } else {
      stopGpsWatch();
    }
    return () => {
      stopGpsWatch();
    };
  }, [bus?.liveTrip?.isLive, startGpsWatch, stopGpsWatch]);

  // Re-acquire screen wake lock when returning to tab
  useEffect(() => {
    const onVisible = () => {
      if (bus?.liveTrip?.isLive && document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [bus?.liveTrip?.isLive, requestWakeLock]);

  const handleStartTrip = async () => {
    if (!bus?._id) return;
    setActionBusy(true);
    try {
      const res = await axios.post('/bus-tracking/trip/start', {
        busId: bus._id,
        tripType,
      });
      setBus(res.data.bus);
      setStopTimeline(res.data.stopTimeline || []);
      setNextStopIndex(res.data.nextStopIndex ?? 0);
      toast.success(`${tripType} trip live! Keep this screen open while driving.`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to start trip');
    } finally {
      setActionBusy(false);
    }
  };

  const handleEndTrip = async () => {
    if (!bus?._id) return;
    setActionBusy(true);
    try {
      const res = await axios.post('/bus-tracking/trip/end', { busId: bus._id });
      stopGpsWatch();
      setBus(res.data.bus);
      toast.success('Trip ended. Live GPS sharing stopped.');
      loadAssignedBus();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to end trip');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkStopReached = async (stopName) => {
    if (!bus?._id || !bus.liveTrip?.isLive) return;
    try {
      const res = await axios.post('/bus-tracking/trip/stop-reached', {
        busId: bus._id,
        stopName,
      });
      setStopTimeline(res.data.stopTimeline || []);
      setNextStopIndex(res.data.nextStopIndex ?? 0);
      toast.success(`Marked "${stopName}" reached`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update stop');
    }
  };

  const handleLogout = () => {
    stopGpsWatch();
    safeStorage.clear();
    navigate('/login');
  };

  const isLive = Boolean(bus?.liveTrip?.isLive);
  const nextStop = stopTimeline[nextStopIndex] || null;
  const reachedCount = stopTimeline.filter((s) => s.status === 'Reached').length;

  if (loading && !bus) {
    return (
      <div className="min-h-[360px] flex items-center justify-center text-[13px] font-semibold text-slate-500">
        <RefreshCw size={16} className="animate-spin text-[#1A6EC4] mr-2" />
        Loading driver console...
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] p-4 md:p-6 pb-24">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header Card */}
        <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
              <Bus size={20} />
            </div>
            <div className="min-w-0">
              <h1 className="text-[18px] font-bold text-slate-800 tracking-tight truncate">
                {bus ? `Bus #${bus.busNumber} — Driver Console` : 'Driver Console'}
              </h1>
              <p className="text-[12px] text-slate-500 truncate">
                {bus ? `Route: ${bus.route}` : 'Live GPS Trip Broadcasting'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAssignedBus}
              className="p-2 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh bus state"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut size={13} /> Logout
            </button>
          </div>
        </div>

        {errorMsg ? (
          <DashboardPanel title="Bus Assignment Needed">
            <div className="py-10 text-center space-y-2">
              <AlertTriangle size={34} className="mx-auto text-[#F2A900]" />
              <p className="text-[13.5px] font-semibold text-slate-700">{errorMsg}</p>
            </div>
          </DashboardPanel>
        ) : (
          <>
            {/* Status KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <KpiGradientCard
                variant={isLive ? 'teal' : 'royal'}
                title="Trip Status"
                value={isLive ? `LIVE (${tripType})` : 'Standby'}
                subtitle={
                  isLive
                    ? gpsStatus === 'active'
                      ? `GPS ±${lastCoords?.accuracy || 0}m • ${lastCoords?.speedKmh || 0} km/h`
                      : 'Acquiring phone GPS...'
                    : 'Ready to start trip'
                }
                icon={Navigation}
              />
              <KpiGradientCard
                variant="amber"
                title="Stop Progress"
                value={`${reachedCount} / ${stopTimeline.length}`}
                subtitle={nextStop ? `Next: ${nextStop.stopName}` : 'No stops configured'}
                icon={MapPin}
              />
              <KpiGradientCard
                variant="coral"
                title="Screen Wake Lock"
                value={wakeLockActive ? 'Protected' : isLive ? 'Standard' : 'Idle'}
                subtitle={
                  lastSyncedAt
                    ? `Last ping ${new Date(lastSyncedAt).toLocaleTimeString()}`
                    : 'Keep browser open on trip'
                }
                icon={ShieldCheck}
              />
            </div>

            {/* Primary Trip Control Widget */}
            <DashboardPanel title="Live GPS Broadcast Controls">
              <div className="space-y-4">
                {!isLive ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 p-4 rounded-md border border-slate-200/80">
                    <div className="space-y-2">
                      <div className="text-[12px] font-bold text-slate-700 uppercase">
                        Select Trip Direction
                      </div>
                      <div className="inline-flex bg-white p-0.5 rounded border border-slate-200">
                        {['Pickup', 'Drop'].map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setTripType(mode)}
                            className={`px-4 py-1.5 rounded text-[12.5px] font-semibold cursor-pointer ${
                              tripType === mode
                                ? 'bg-[#0A4A8F] text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {mode === 'Pickup' ? 'Morning Pickup' : 'Afternoon Drop'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleStartTrip}
                      className="px-6 py-3.5 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md font-bold text-[14px] inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      <Play size={18} /> Start Trip &amp; Share Phone GPS
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#26BFA3]/10 p-4 rounded-md border border-[#26BFA3]/40">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[#147a67] font-bold text-[14px]">
                        <Wifi size={16} className="animate-pulse" />
                        Broadcasting Live Location ({tripType})
                      </div>
                      <p className="text-[12px] text-slate-600">
                        Students &amp; parents on Bus #{bus.busNumber} are receiving live ETA updates.
                        Keep this page open while driving.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleEndTrip}
                      className="px-5 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-md font-bold text-[13.5px] inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      <Square size={16} /> End Trip
                    </button>
                  </div>
                )}

                {gpsStatus === 'error' && isLive && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded text-[12px] text-rose-700">
                    GPS signal paused or denied. You can still tap &quot;Mark Reached&quot; on stops
                    below so students stay updated.
                  </div>
                )}
              </div>
            </DashboardPanel>

            {/* Stop Checklist */}
            <DashboardPanel title={`Route Stops (${tripType} Order)`}>
              {stopTimeline.length > 0 ? (
                <div className="space-y-2.5">
                  {stopTimeline.map((st, idx) => {
                    const isReached = st.status === 'Reached' || st.status === 'Passed';
                    const isNext = idx === nextStopIndex && isLive && !isReached;
                    return (
                      <div
                        key={st.stopName}
                        className={`p-3 rounded-md border flex flex-wrap items-center justify-between gap-3 ${
                          isReached
                            ? 'bg-[#26BFA3]/10 border-[#26BFA3]/30'
                            : isNext
                            ? 'bg-[#EBF3FC] border-[#0A4A8F]'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0 ${
                              isReached
                                ? 'bg-[#26BFA3] text-white'
                                : isNext
                                ? 'bg-[#0A4A8F] text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isReached ? <CheckCircle2 size={15} /> : idx + 1}
                          </span>
                          <div>
                            <div className="font-semibold text-[13.5px] text-slate-800">
                              {st.stopName}
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-2">
                              {st.scheduledTime && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock size={11} /> {st.scheduledTime}
                                </span>
                              )}
                              {st.distanceMeters !== null && !isReached && (
                                <span>• {(st.distanceMeters / 1000).toFixed(2)} km away</span>
                              )}
                              {st.lat == null && (
                                <span className="text-[#9a6b00]">• Manual tap stop (No GPS pin)</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {isLive && !isReached ? (
                          <button
                            type="button"
                            onClick={() => handleMarkStopReached(st.stopName)}
                            className="px-3 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-[11.5px] font-semibold cursor-pointer"
                          >
                            Mark Reached
                          </button>
                        ) : (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                              isReached
                                ? 'bg-[#26BFA3]/20 text-[#147a67]'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {st.status}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-10 text-center text-[13px] text-slate-400">
                  No stops are configured on this route yet.
                </div>
              )}
            </DashboardPanel>
          </>
        )}
      </div>

      {/* Floating Persistent Quick-Access Driver Bar while Live */}
      {isLive && bus && (
        <div className="fixed bottom-4 inset-x-4 max-w-xl mx-auto bg-[#0A4A8F] text-white rounded-md shadow-xl border border-white/15 px-4 py-2.5 flex items-center justify-between gap-3 z-40">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#2CE2B7]">
              GPS LIVE • {tripType}
            </div>
            <div className="text-[13px] font-semibold truncate">
              {nextStop && nextStop.status !== 'Reached'
                ? `Next: ${nextStop.stopName}`
                : 'Final Stop Reached'}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {nextStop && nextStop.status !== 'Reached' && (
              <button
                type="button"
                onClick={() => handleMarkStopReached(nextStop.stopName)}
                className="px-3 py-1.5 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded text-[12px] font-bold cursor-pointer"
              >
                Reached
              </button>
            )}
            <button
              type="button"
              onClick={handleEndTrip}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[12px] font-bold cursor-pointer"
            >
              End
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DriverDashboard;

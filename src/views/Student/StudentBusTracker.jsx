'use client';

import { safeStorage } from '@/lib/routerCompat';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  Bus,
  Navigation,
  MapPin,
  Clock,
  Phone,
  Bell,
  BellRing,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const LEAFLET_CSS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';

const loadLeaflet = () => {
  if (typeof window !== 'undefined' && window.L) {
    return Promise.resolve(window.L);
  }
  return new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${LEAFLET_CSS_URL}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = LEAFLET_CSS_URL;
      document.head.appendChild(link);
    }

    const existing = document.querySelector(`script[src="${LEAFLET_JS_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.L));
      existing.addEventListener('error', reject);
      return;
    }

    const script = document.createElement('script');
    script.src = LEAFLET_JS_URL;
    script.async = true;
    script.onload = () => resolve(window.L);
    script.onerror = reject;
    document.body.appendChild(script);
  });
};

const urlBase64ToUint8Array = (base64String) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

const StudentBusTracker = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alertMeters, setAlertMeters] = useState(1000);
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      setAlertsEnabled(true);
    }
  }, []);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const notifiedTripRef = useRef('');

  const fetchLiveBus = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.get('/bus-tracking/my-bus');
      setData(res.data);
    } catch {
      if (!silent) toast.error('Failed to fetch live bus status');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLiveBus(false);
    const interval = setInterval(() => fetchLiveBus(true), 6000);

    // Optional instant SSE wakeup alongside polling fallback
    let eventSource = null;
    const token = safeStorage.getItem('token');
    if (token && typeof EventSource !== 'undefined') {
      try {
        const sseUrl = `${api.defaults.baseURL}/bus-tracking/my-bus/stream?token=${encodeURIComponent(
          token
        )}`;
        eventSource = new EventSource(sseUrl);
        eventSource.onmessage = () => {
          fetchLiveBus(true);
        };
      } catch {
        // Fallback polling continues cleanly
      }
    }

    return () => {
      clearInterval(interval);
      if (eventSource) eventSource.close();
    };
  }, [fetchLiveBus]);

  // Trigger instant in-app + browser notification when bus comes within threshold
  useEffect(() => {
    const trip = data?.liveTrip;
    const myStop = data?.myStopInfo;
    if (!trip?.isLive || !myStop || !alertsEnabled) return;
    if (myStop.status === 'Reached' || myStop.status === 'Passed') return;

    const tripKey = String(trip.startedAt || 'active');
    if (notifiedTripRef.current === tripKey) return;

    const withinDistance =
      myStop.distanceMeters !== null && myStop.distanceMeters <= alertMeters;
    const isNext = myStop.status === 'Next';
    if (!withinDistance && !isNext) return;

    notifiedTripRef.current = tripKey;
    const msg =
      myStop.etaMinutes !== null
        ? `Bus #${data.bus?.busNumber} is ~${myStop.etaMinutes} min away from ${myStop.stopName}!`
        : `Bus #${data.bus?.busNumber} is heading next to ${myStop.stopName}!`;

    toast.success(msg, { duration: 6000 });
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(`Bus #${data.bus?.busNumber} Approaching`, { body: msg });
      } catch {
        // Ignore browser notification restrictions
      }
    }
  }, [data, alertsEnabled, alertMeters]);

  // Render & update Leaflet map markers cleanly
  useEffect(() => {
    if (!data?.assigned || !mapContainerRef.current) return;

    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !mapContainerRef.current || !L) return;

        if (!mapRef.current) {
          const map = L.map(mapContainerRef.current).setView([28.6139, 77.209], 13);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
          }).addTo(map);
          mapRef.current = map;
          layerGroupRef.current = L.layerGroup().addTo(map);
          setTimeout(() => map.invalidateSize(), 200);
        }

        const layerGroup = layerGroupRef.current;
        layerGroup.clearLayers();

        const points = [];
        const timeline = data.stopTimeline || [];
        const routeLineCoords = [];

        timeline.forEach((st, idx) => {
          if (st.lat == null || st.lng == null) return;
          const isMine =
            data.myStopName &&
            st.stopName.toLowerCase() === data.myStopName.toLowerCase();
          routeLineCoords.push([st.lat, st.lng]);
          points.push([st.lat, st.lng]);

          const stopIcon = L.divIcon({
            className: 'custom-stop-marker',
            html: `<div style="width:24px;height:24px;border-radius:999px;background:${
              isMine ? '#F2A900' : st.status === 'Reached' ? '#26BFA3' : '#0A4A8F'
            };color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${
              idx + 1
            }</div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12],
          });

          L.marker([st.lat, st.lng], { icon: stopIcon })
            .bindPopup(
              `<b>${st.stopName}</b>${isMine ? ' (Your Stop)' : ''}<br/>Status: ${st.status}${
                st.etaMinutes !== null ? `<br/>ETA: ~${st.etaMinutes} min` : ''
              }`
            )
            .addTo(layerGroup);
        });

        if (routeLineCoords.length >= 2) {
          L.polyline(routeLineCoords, { color: '#1A6EC4', weight: 4, opacity: 0.7 }).addTo(
            layerGroup
          );
        }

        if (data.liveTrip?.isLive && data.liveTrip.lat != null && data.liveTrip.lng != null) {
          const busPos = [data.liveTrip.lat, data.liveTrip.lng];
          points.push(busPos);
          const busIcon = L.divIcon({
            className: 'custom-bus-marker',
            html: `<div style="padding:4px 8px;border-radius:6px;background:#0A4A8F;color:#fff;font-size:11px;font-weight:800;border:2px solid #26BFA3;box-shadow:0 3px 10px rgba(0,0,0,0.35);white-space:nowrap;">🚌 #${
              data.bus?.busNumber || 'BUS'
            }</div>`,
            iconSize: [64, 26],
            iconAnchor: [32, 13],
          });
          L.marker(busPos, { icon: busIcon, zIndexOffset: 1000 })
            .bindPopup(
              `<b>Bus #${data.bus?.busNumber}</b> (${data.liveTrip.tripType})<br/>Speed: ${
                data.liveTrip.speedKmh || 0
              } km/h`
            )
            .addTo(layerGroup);
        }

        if (points.length === 1) {
          mapRef.current.setView(points[0], 15);
        } else if (points.length > 1) {
          mapRef.current.fitBounds(points, { padding: [35, 35], maxZoom: 16 });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [data]);

  // Cleanup Leaflet map on unmount
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  const syncPushSubscription = useCallback(async (thresholdMeters) => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    try {
      const reg = await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        const vapidRes = await api.get('/bus-tracking/vapid-public-key');
        const publicKey = vapidRes.data?.publicKey;
        if (!publicKey) return false;
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }
      await api.post('/bus-tracking/alerts/subscribe', {
        subscription,
        alertDistanceMeters: thresholdMeters,
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (alertsEnabled) {
      syncPushSubscription(alertMeters);
    }
  }, [alertsEnabled, alertMeters, syncPushSubscription]);

  const handleEnableAlerts = async () => {
    setSubscribing(true);
    try {
      if (typeof Notification !== 'undefined') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          toast.error('Please allow notifications in browser settings for arrival alerts.');
          setSubscribing(false);
          return;
        }
      }
      setAlertsEnabled(true);
      const synced = await syncPushSubscription(alertMeters);
      toast.success(
        synced
          ? `Lock-screen push & alerts active within ${(alertMeters / 1000).toFixed(1)} km!`
          : `In-app alerts active within ${(alertMeters / 1000).toFixed(1)} km!`
      );
    } finally {
      setSubscribing(false);
    }
  };

  const handleSendTestAlert = async () => {
    setSubscribing(true);
    try {
      await syncPushSubscription(alertMeters);
      const res = await api.post('/bus-tracking/alerts/test');
      toast.success(res.data?.message || 'Test push notification sent!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to send test notification');
    } finally {
      setSubscribing(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-[340px] flex items-center justify-center text-[13px] font-semibold text-slate-500">
        <RefreshCw size={16} className="animate-spin text-[#1A6EC4] mr-2" />
        Loading live bus tracker...
      </div>
    );
  }

  if (!data?.assigned) {
    return (
      <DashboardPanel title="Live Bus Tracker">
        <div className="py-12 text-center space-y-2">
          <Bus size={34} className="mx-auto text-slate-300" />
          <p className="text-[14px] font-semibold text-slate-700">
            No School Bus Assigned to Your Account
          </p>
          <p className="text-[12px] text-slate-400">
            Contact School Admin or submit a Bus Request under Raise Issue to get assigned.
          </p>
        </div>
      </DashboardPanel>
    );
  }

  const { bus, myStopName, myStopInfo, liveTrip, stopTimeline = [] } = data;
  const isLive = Boolean(liveTrip?.isLive);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <Bus size={20} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] font-bold text-slate-800 tracking-tight truncate">
              Live Bus Tracker — #{bus.busNumber}
            </h1>
            <p className="text-[12px] text-slate-500 truncate">
              Route: {bus.route} • Your Stop: <b>{myStopName || 'Not Set'}</b>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {bus.driver?.phone && (
            <a
              href={`tel:${bus.driver.phone}`}
              className="px-3 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-semibold text-[#0A4A8F] inline-flex items-center gap-1.5"
            >
              <Phone size={13} /> Call Driver
            </a>
          )}
          <button
            type="button"
            onClick={() => fetchLiveBus(false)}
            className="p-2 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
            title="Refresh now"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
          </button>
        </div>
      </div>

      {/* Live ETA KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiGradientCard
          variant={isLive ? 'teal' : 'coral'}
          title="Live Status"
          value={isLive ? `LIVE (${liveTrip.tripType})` : 'Not On Trip'}
          subtitle={
            isLive
              ? liveTrip.isSignalStale
                ? `Last update ${liveTrip.secondsSinceLastPing}s ago (Stale)`
                : `Updated ${liveTrip.secondsSinceLastPing ?? 0}s ago • ${liveTrip.speedKmh || 0} km/h`
              : 'Driver has not started trip yet'
          }
          icon={Navigation}
        />
        <KpiGradientCard
          variant="royal"
          title="ETA to Your Stop"
          value={
            !isLive
              ? myStopInfo?.scheduledTime || 'Scheduled'
              : myStopInfo?.status === 'Reached'
              ? 'Arrived!'
              : myStopInfo?.etaMinutes !== null && myStopInfo?.etaMinutes !== undefined
              ? `~${myStopInfo.etaMinutes} min`
              : myStopInfo?.status || 'Tracking'
          }
          subtitle={
            myStopInfo?.distanceMeters !== null && myStopInfo?.distanceMeters !== undefined && isLive
              ? `${(myStopInfo.distanceMeters / 1000).toFixed(2)} km from ${myStopName}`
              : `Stop: ${myStopName || 'Assigned Stop'}`
          }
          icon={Clock}
        />
        <KpiGradientCard
          variant="amber"
          title="Operator"
          value={bus.driver?.name || 'Driver'}
          subtitle={bus.driver?.phone || 'On Route Duty'}
          icon={Bus}
        />
      </div>

      {isLive && liveTrip.isSignalStale && (
        <div className="p-3 bg-[#FFFBF0] border border-[#F2A900] rounded-md flex items-center gap-2.5 text-[12px] text-[#9a6b00]">
          <AlertTriangle size={16} className="shrink-0" />
          <span>
            Driver GPS signal hasn&apos;t refreshed for {liveTrip.secondsSinceLastPing}s (phone screen
            may be locked or in a low-network zone). Showing last known position.
          </span>
        </div>
      )}

      {/* Map + Timeline Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <DashboardPanel
          title="Live Route Map"
          className="lg:col-span-7"
          rightSlot={
            <div className="flex items-center gap-2">
              <select
                aria-label="Alert threshold distance"
                className="px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px]"
                value={alertMeters}
                onChange={(e) => setAlertMeters(Number(e.target.value))}
              >
                <option value={500}>Alert at 500m</option>
                <option value={1000}>Alert at 1 km</option>
                <option value={2000}>Alert at 2 km</option>
              </select>
              <button
                type="button"
                disabled={subscribing}
                onClick={handleEnableAlerts}
                className={`px-2.5 py-1 rounded text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  alertsEnabled
                    ? 'bg-[#26BFA3]/15 text-[#147a67] border border-[#26BFA3]/40'
                    : 'bg-[#0A4A8F] text-white'
                }`}
              >
                {alertsEnabled ? <BellRing size={12} /> : <Bell size={12} />}
                {alertsEnabled ? 'Alerts On' : 'Notify Me'}
              </button>
              {alertsEnabled && (
                <button
                  type="button"
                  disabled={subscribing}
                  onClick={handleSendTestAlert}
                  className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11.5px] font-semibold text-slate-700 cursor-pointer"
                >
                  Test Push
                </button>
              )}
            </div>
          }
        >
          <div
            ref={mapContainerRef}
            className="w-full h-[360px] rounded border border-slate-200 bg-slate-100 z-0"
          />
          <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F2A900]" /> Your Stop
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#26BFA3]" /> Reached
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0A4A8F]" /> Upcoming Stop / Live Bus
            </span>
          </div>
        </DashboardPanel>

        <DashboardPanel title={`Stop Progress (${liveTrip?.tripType || 'Pickup'})`} className="lg:col-span-5">
          {stopTimeline.length > 0 ? (
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {stopTimeline.map((st, idx) => {
                const isMine =
                  myStopName && st.stopName.toLowerCase() === myStopName.toLowerCase();
                const isReached = st.status === 'Reached' || st.status === 'Passed';
                return (
                  <div
                    key={st.stopName}
                    className={`p-3 rounded-md border flex items-center justify-between gap-2.5 ${
                      isMine
                        ? 'bg-[#FFFBF0] border-[#F2A900]'
                        : isReached
                        ? 'bg-[#26BFA3]/10 border-[#26BFA3]/30'
                        : st.status === 'Next'
                        ? 'bg-[#EBF3FC] border-[#0A4A8F]/40'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                          isReached
                            ? 'bg-[#26BFA3] text-white'
                            : isMine
                            ? 'bg-[#F2A900] text-slate-900'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isReached ? <CheckCircle2 size={13} /> : idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-[12.5px] text-slate-800 truncate">
                          {st.stopName} {isMine ? '(You)' : ''}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {st.scheduledTime ? `Sched: ${st.scheduledTime}` : 'Route Stop'}
                          {isLive && st.distanceMeters !== null && !isReached
                            ? ` • ${(st.distanceMeters / 1000).toFixed(2)} km`
                            : ''}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {isReached ? (
                        <span className="text-[10.5px] font-bold text-[#147a67]">Reached</span>
                      ) : isLive && st.etaMinutes !== null ? (
                        <span className="text-[11.5px] font-bold text-[#0A4A8F]">
                          ~{st.etaMinutes}m
                        </span>
                      ) : (
                        <span className="text-[10.5px] text-slate-400">{st.status}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center text-[12.5px] text-slate-400">
              <MapPin size={24} className="mx-auto mb-1 text-slate-300" />
              No stops configured on this route.
            </div>
          )}
        </DashboardPanel>
      </div>
    </div>
  );
};

export default StudentBusTracker;

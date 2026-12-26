'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Crosshair, X, Check, ExternalLink, Map as MapIcon, Satellite, Navigation } from 'lucide-react';
import toast from 'react-hot-toast';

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

    const existingScript = document.querySelector(`script[src="${LEAFLET_JS_URL}"]`);
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.L));
      existingScript.addEventListener('error', reject);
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

const DEFAULT_COORDS = { lat: 28.6139, lng: 77.209 };

const isValidCoordinatePair = (lat, lng) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180;

const MapPickerModal = ({ initialCoords, stopLabel, onSelect, onClose }) => {
  const initialLat = Number(initialCoords?.lat);
  const initialLng = Number(initialCoords?.lng);
  const hasInitial = isValidCoordinatePair(initialLat, initialLng) && initialCoords?.lat !== null && initialCoords?.lng !== null && initialCoords?.lat !== '' && initialCoords?.lng !== '';

  const startCoords = hasInitial
    ? { lat: Number(initialLat.toFixed(6)), lng: Number(initialLng.toFixed(6)) }
    : DEFAULT_COORDS;

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const baseLayerRef = useRef(null);
  const labelsLayerRef = useRef(null);
  const leafletRef = useRef(null);

  const [coords, setCoords] = useState(startCoords);
  const [latInput, setLatInput] = useState(String(startCoords.lat));
  const [lngInput, setLngInput] = useState(String(startCoords.lng));
  const [mapView, setMapView] = useState('street'); // 'street' | 'satellite'
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [locating, setLocating] = useState(false);

  const syncCoordInputs = (next) => {
    setCoords(next);
    setLatInput(String(next.lat));
    setLngInput(String(next.lng));
  };

  const applyTileLayers = (L, map, viewMode) => {
    if (!L || !map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }
    if (labelsLayerRef.current) {
      map.removeLayer(labelsLayerRef.current);
      labelsLayerRef.current = null;
    }

    if (viewMode === 'satellite') {
      baseLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri',
          maxZoom: 19,
        }
      ).addTo(map);
      labelsLayerRef.current = L.tileLayer(
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          pane: 'overlayPane',
        }
      ).addTo(map);
    } else {
      baseLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
    }
  };

  useEffect(() => {
    let active = true;

    loadLeaflet()
      .then((L) => {
        if (!active || !mapContainerRef.current || !L) return;

        leafletRef.current = L;
        const map = L.map(mapContainerRef.current).setView([startCoords.lat, startCoords.lng], 15);
        applyTileLayers(L, map, mapView);

        const marker = L.marker([startCoords.lat, startCoords.lng], { draggable: true }).addTo(map);
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          syncCoordInputs({
            lat: Number(pos.lat.toFixed(6)),
            lng: Number(pos.lng.toFixed(6)),
          });
        });

        map.on('click', (e) => {
          const { lat, lng } = e.latlng;
          marker.setLatLng([lat, lng]);
          syncCoordInputs({
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
          });
        });

        mapInstanceRef.current = map;
        markerRef.current = marker;
        setMapReady(true);

        setTimeout(() => map.invalidateSize(), 200);
      })
      .catch(() => {
        if (active) setMapFailed(true);
      });

    return () => {
      active = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
        baseLayerRef.current = null;
        labelsLayerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCoords]);

  useEffect(() => {
    if (mapReady && leafletRef.current && mapInstanceRef.current) {
      applyTileLayers(leafletRef.current, mapInstanceRef.current, mapView);
    }
  }, [mapView, mapReady]);

  const movePinTo = (nextCoords, zoomLevel = 16) => {
    syncCoordInputs(nextCoords);
    if (mapInstanceRef.current && markerRef.current) {
      const targetZoom = Math.max(mapInstanceRef.current.getZoom(), zoomLevel);
      mapInstanceRef.current.setView([nextCoords.lat, nextCoords.lng], targetZoom);
      markerRef.current.setLatLng([nextCoords.lat, nextCoords.lng]);
    }
  };

  const handleLatInputChange = (raw) => {
    const commaMatch = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (commaMatch) {
      const parsedLat = Number(commaMatch[1]);
      const parsedLng = Number(commaMatch[2]);
      setLatInput(commaMatch[1]);
      setLngInput(commaMatch[2]);
      if (isValidCoordinatePair(parsedLat, parsedLng)) {
        movePinTo({ lat: Number(parsedLat.toFixed(6)), lng: Number(parsedLng.toFixed(6)) });
      }
      return;
    }
    setLatInput(raw);
  };

  const handleApplyManualCoords = () => {
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (latInput.trim() === '' || lngInput.trim() === '' || !isValidCoordinatePair(lat, lng)) {
      toast.error('Enter valid Latitude (-90 to 90) and Longitude (-180 to 180)');
      return;
    }
    const next = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    movePinTo(next);
    toast.success('Map centered on entered coordinates');
  };

  const handleCoordKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleApplyManualCoords();
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = {
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        };
        movePinTo(next, 17);
        setLocating(false);
        toast.success('Centered on your current location');
      },
      () => {
        setLocating(false);
        toast.error('Unable to access GPS location. Please allow permission or enter coordinates.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleConfirm = () => {
    const parsedLat = Number(latInput);
    const parsedLng = Number(lngInput);
    const finalCoords =
      latInput.trim() !== '' && lngInput.trim() !== '' && isValidCoordinatePair(parsedLat, parsedLng)
        ? { lat: Number(parsedLat.toFixed(6)), lng: Number(parsedLng.toFixed(6)) }
        : coords;
    const link = `https://www.google.com/maps?q=${finalCoords.lat},${finalCoords.lng}`;
    onSelect({ coords: finalCoords, link });
    onClose();
  };

  const osmPreviewUrl = `https://www.google.com/maps?q=${coords.lat},${coords.lng}`;

  return (
    <div
      className="fixed inset-0 z-[130] bg-slate-900/65 backdrop-blur-[2px] flex justify-center modal-overlay-safe"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[calc(100vh-6.5rem)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#0A4A8F] text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0 text-left">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <MapPin size={15} /> Choose Stop Location on Map
            </h3>
            <p className="text-[11px] text-white/75 truncate">
              {stopLabel
                ? `Click map, switch to Satellite View, or enter coordinates for "${stopLabel}"`
                : 'Click map, switch to Satellite View, or enter coordinates below'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-4 space-y-3 flex-1 overflow-y-auto custom-scrollbar">
          {/* Map Controls & View Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F2F5F8] border border-slate-200 rounded-md px-3 py-2 text-xs">
            <div className="inline-flex rounded border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setMapView('street')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                  mapView === 'street'
                    ? 'bg-[#0A4A8F] text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <MapIcon size={12} /> Street Map
              </button>
              <button
                type="button"
                onClick={() => setMapView('satellite')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                  mapView === 'satellite'
                    ? 'bg-[#0A4A8F] text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Satellite size={12} /> Satellite View
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={locating}
                className="px-2.5 py-1 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <Crosshair size={12} />
                {locating ? 'Locating...' : 'My Location'}
              </button>
              <a
                href={osmPreviewUrl}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 bg-white border border-slate-200 text-[#1A6EC4] hover:border-[#1A6EC4] rounded text-[11px] font-semibold inline-flex items-center gap-1"
              >
                Open Maps <ExternalLink size={11} />
              </a>
            </div>
          </div>

          {/* Direct Coordinate Entry Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-slate-50 border border-slate-200 rounded-md p-2.5 text-left">
            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Latitude (or paste Lat, Lng)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="e.g. 28.613900"
                value={latInput}
                onChange={(e) => handleLatInputChange(e.target.value)}
                onKeyDown={handleCoordKeyDown}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs font-mono outline-none focus:border-[#1A6EC4]"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Longitude
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="e.g. 77.209000"
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
                onKeyDown={handleCoordKeyDown}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs font-mono outline-none focus:border-[#1A6EC4]"
              />
            </div>
            <div className="sm:col-span-4">
              <button
                type="button"
                onClick={handleApplyManualCoords}
                className="w-full px-3 py-1.5 bg-white border border-[#1A6EC4] text-[#0A4A8F] hover:bg-[#EBF3FC] rounded text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Navigation size={12} /> Go to Coordinates
              </button>
            </div>
          </div>

          {mapFailed ? (
            <div className="border border-dashed border-slate-300 rounded-md bg-[#F2F5F8] p-4 text-xs text-slate-600 text-left">
              Interactive map tiles could not load right now. Enter <strong>Latitude</strong> and{' '}
              <strong>Longitude</strong> above or click <strong>My Location</strong>, then click{' '}
              <strong>Use This Location</strong>.
            </div>
          ) : (
            <div className="relative rounded-md overflow-hidden border border-slate-200 bg-slate-100">
              {!mapReady && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#F2F5F8] text-xs font-semibold text-slate-500">
                  Loading interactive map...
                </div>
              )}
              <div ref={mapContainerRef} className="w-full h-[320px]" />
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-slate-500 truncate">
            Selected: {coords.lat}, {coords.lng} ({mapView === 'satellite' ? 'Satellite' : 'Street'})
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-white border border-slate-200 text-slate-600 rounded text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-4 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check size={13} /> Use This Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapPickerModal;

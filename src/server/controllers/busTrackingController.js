const jwt = require("jsonwebtoken");
const Bus = require("../models/busSchema");
const Staff = require("../models/staffSchema");
const Student = require("../models/studentSchema");
const User = require("../models/userSchema");
const PushSubscription = require("../models/pushSubscriptionSchema");

let webpush = null;
try {
  webpush = require("web-push");
} catch {
  webpush = null;
}

const getConfiguredWebPush = () => {
  if (!webpush) return null;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@schoolmanagement.local";
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return webpush;
};

const REACHED_GEOFENCE_METERS = 120;
const MAX_ACCEPTABLE_ACCURACY_METERS = 200;
const TRIP_STALE_TIMEOUT_MS = 3 * 60 * 60 * 1000; // 3 hours safety auto-expire

const toRad = (deg) => (deg * Math.PI) / 180;

const haversineMeters = (lat1, lng1, lat2, lng2) => {
  if (
    lat1 === null ||
    lat1 === undefined ||
    lng1 === null ||
    lng1 === undefined ||
    lat2 === null ||
    lat2 === undefined ||
    lng2 === null ||
    lng2 === undefined
  ) {
    return null;
  }
  const R = 6371000;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

const getOrderedStops = (stops = [], tripType = "Pickup") => {
  const list = Array.isArray(stops) ? [...stops] : [];
  return tripType === "Drop" ? list.reverse() : list;
};

const computeEtaMinutes = (distanceMeters, speedKmh = 0) => {
  if (distanceMeters === null || distanceMeters === undefined) return null;
  if (distanceMeters <= REACHED_GEOFENCE_METERS) return 0;
  const effectiveSpeed = speedKmh > 5 ? Math.min(Number(speedKmh), 70) : 25;
  const roadMeters = distanceMeters * 1.25;
  return Math.max(1, Math.round((roadMeters / 1000 / effectiveSpeed) * 60));
};

const evaluateStopsAndEta = (bus, lat, lng, speedKmh, tripType, completedStopNames = []) => {
  const ordered = getOrderedStops(bus?.stops, tripType);
  const completedSet = new Set(completedStopNames.map((n) => String(n).toLowerCase()));

  let highestReachedIdx = -1;
  ordered.forEach((st, idx) => {
    const nameKey = String(st.stopName || "").toLowerCase();
    if (completedSet.has(nameKey)) {
      highestReachedIdx = Math.max(highestReachedIdx, idx);
      return;
    }
    if (lat !== null && lng !== null && st.lat !== null && st.lng !== null) {
      const dist = haversineMeters(lat, lng, st.lat, st.lng);
      if (dist !== null && dist <= REACHED_GEOFENCE_METERS) {
        completedSet.add(nameKey);
        highestReachedIdx = Math.max(highestReachedIdx, idx);
      }
    }
  });

  const updatedCompletedNames = ordered
    .filter((st) => completedSet.has(String(st.stopName || "").toLowerCase()))
    .map((st) => st.stopName);

  const nextStopIndex =
    highestReachedIdx + 1 < ordered.length ? highestReachedIdx + 1 : ordered.length - 1;

  const stopTimeline = ordered.map((st, idx) => {
    const reached = completedSet.has(String(st.stopName || "").toLowerCase());
    const distanceMeters =
      lat !== null && lng !== null && st.lat !== null && st.lng !== null
        ? haversineMeters(lat, lng, st.lat, st.lng)
        : null;
    const etaMinutes = reached ? 0 : computeEtaMinutes(distanceMeters, speedKmh);
    const status = reached
      ? "Reached"
      : idx === nextStopIndex
      ? "Next"
      : idx < highestReachedIdx
      ? "Passed"
      : "Upcoming";
    return {
      stopName: st.stopName,
      lat: st.lat ?? null,
      lng: st.lng ?? null,
      scheduledTime: tripType === "Drop" ? st.dropTime || "" : st.pickupTime || "",
      distanceMeters,
      etaMinutes,
      status,
    };
  });

  return {
    ordered,
    updatedCompletedNames,
    highestReachedIdx,
    nextStopIndex,
    stopTimeline,
  };
};

// In-memory SSE subscriber registry keyed by busId string
const busSseClients = new Map();

const broadcastBusUpdate = (busId, payload) => {
  const streamsMap = globalThis.__edumanageBusSseStreams;
  if (streamsMap) {
    const callbacks = streamsMap.get(String(busId));
    if (callbacks) {
      for (const cb of callbacks) {
        try {
          cb(payload);
        } catch {
          callbacks.delete(cb);
        }
      }
    }
  }
  const clients = busSseClients.get(String(busId));
  if (!clients || clients.size === 0) return;
  const serialized = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(serialized);
    } catch {
      clients.delete(res);
    }
  }
};

const resolveTargetBusForDriver = async (req, explicitBusId = null) => {
  if (explicitBusId && ["Admin", "ManagementCell"].includes(req.user.role)) {
    return Bus.findById(explicitBusId).populate("driver", "name phone");
  }
  const staff = await Staff.findOne({ user: req.user._id });
  if (staff) {
    const assigned = await Bus.findOne({ driver: staff._id }).populate("driver", "name phone");
    if (assigned) return assigned;
  }
  if (explicitBusId) {
    return Bus.findById(explicitBusId).populate("driver", "name phone");
  }
  return null;
};

const notifyApproachingStudents = async (bus, stopTimeline) => {
  const wp = getConfiguredWebPush();
  if (!wp || !bus.liveTrip?.isLive || !bus.liveTrip?.startedAt) return;

  const tripStart = new Date(bus.liveTrip.startedAt);
  const subs = await PushSubscription.find({
    $or: [
      { lastNotifiedTripStartedAt: null },
      { lastNotifiedTripStartedAt: { $ne: tripStart } },
    ],
  }).populate("student", "bus busStop");

  const matchingSubs = subs.filter(
    (s) => s.student && String(s.student.bus) === String(bus._id) && s.student.busStop
  );
  if (matchingSubs.length === 0) return;

  const stopLookup = new Map(
    stopTimeline.map((st) => [String(st.stopName || "").toLowerCase(), st])
  );

  for (const sub of matchingSubs) {
    const stopInfo = stopLookup.get(String(sub.student.busStop || "").toLowerCase());
    if (!stopInfo || stopInfo.status === "Reached" || stopInfo.status === "Passed") continue;

    const threshold = sub.alertDistanceMeters || 1000;
    const withinDistance =
      stopInfo.distanceMeters !== null && stopInfo.distanceMeters <= threshold;
    const isNextStop = stopInfo.status === "Next";

    if (!withinDistance && !isNextStop) continue;

    const payload = JSON.stringify({
      title: `Bus #${bus.busNumber} Approaching`,
      body:
        stopInfo.etaMinutes !== null
          ? `Arriving at ${stopInfo.stopName} in ~${stopInfo.etaMinutes} min (${Math.round(
              stopInfo.distanceMeters || 0
            )}m away).`
          : `Next stop is your stop: ${stopInfo.stopName}. Please be ready!`,
      url: "/student/bus-track",
    });

    try {
      await wp.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload);
      sub.lastNotifiedTripStartedAt = tripStart;
      await sub.save();
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await PushSubscription.deleteOne({ _id: sub._id });
      }
    }
  }
};

const expireStaleTripIfNeeded = async (bus) => {
  if (!bus?.liveTrip?.isLive || !bus.liveTrip.startedAt) return bus;
  const startedMs = new Date(bus.liveTrip.startedAt).getTime();
  if (Date.now() - startedMs > TRIP_STALE_TIMEOUT_MS) {
    bus.liveTrip.isLive = false;
    bus.liveTrip.lat = null;
    bus.liveTrip.lng = null;
    await bus.save();
  }
  return bus;
};

exports.getDriverAssignedBus = async (req, res) => {
  try {
    const bus = await resolveTargetBusForDriver(req, req.query.busId);
    if (!bus) {
      return res.status(404).json({
        message: "No bus is assigned to your driver profile yet. Contact Fleet Management.",
      });
    }
    await expireStaleTripIfNeeded(bus);

    const { stopTimeline, nextStopIndex } = evaluateStopsAndEta(
      bus,
      bus.liveTrip?.lat ?? null,
      bus.liveTrip?.lng ?? null,
      bus.liveTrip?.speedKmh || 0,
      bus.liveTrip?.tripType || "Pickup",
      bus.liveTrip?.completedStopNames || []
    );

    res.status(200).json({ bus, stopTimeline, nextStopIndex });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.startBusTrip = async (req, res) => {
  try {
    const { tripType = "Pickup", lat = null, lng = null, busId = null } = req.body;
    const bus = await resolveTargetBusForDriver(req, busId);
    if (!bus) {
      return res.status(404).json({ message: "Assigned bus not found." });
    }

    const mode = tripType === "Drop" ? "Drop" : "Pickup";
    const now = new Date();
    const numericLat = lat !== null && lat !== undefined ? Number(lat) : null;
    const numericLng = lng !== null && lng !== undefined ? Number(lng) : null;

    bus.liveTrip = {
      isLive: true,
      tripType: mode,
      lat: Number.isFinite(numericLat) ? numericLat : null,
      lng: Number.isFinite(numericLng) ? numericLng : null,
      speedKmh: 0,
      heading: 0,
      accuracyMeters: null,
      currentStopIndex: -1,
      completedStopNames: [],
      startedAt: now,
      lastPingAt: Number.isFinite(numericLat) ? now : null,
    };
    await bus.save();

    const { stopTimeline, nextStopIndex } = evaluateStopsAndEta(
      bus,
      bus.liveTrip.lat,
      bus.liveTrip.lng,
      0,
      mode,
      []
    );
    broadcastBusUpdate(bus._id, {
      isLive: true,
      tripType: mode,
      lat: bus.liveTrip.lat,
      lng: bus.liveTrip.lng,
      lastPingAt: bus.liveTrip.lastPingAt,
      stopTimeline,
      nextStopIndex,
    });

    res.status(200).json({ message: `${mode} trip started`, bus, stopTimeline, nextStopIndex });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.pingBusLocation = async (req, res) => {
  try {
    const { lat, lng, speedKmh = 0, heading = 0, accuracyMeters = null, busId = null } = req.body;
    const numericLat = Number(lat);
    const numericLng = Number(lng);
    if (!Number.isFinite(numericLat) || !Number.isFinite(numericLng)) {
      return res.status(400).json({ message: "Valid latitude and longitude are required." });
    }

    if (accuracyMeters !== null && Number(accuracyMeters) > MAX_ACCEPTABLE_ACCURACY_METERS) {
      return res.status(200).json({ ignored: true, reason: "Low GPS accuracy" });
    }

    const bus = await resolveTargetBusForDriver(req, busId);
    if (!bus) return res.status(404).json({ message: "Assigned bus not found." });
    if (!bus.liveTrip?.isLive) {
      return res.status(400).json({ message: "Start a trip before sending GPS pings." });
    }

    const { updatedCompletedNames, highestReachedIdx, nextStopIndex, stopTimeline } =
      evaluateStopsAndEta(
        bus,
        numericLat,
        numericLng,
        Number(speedKmh) || 0,
        bus.liveTrip.tripType,
        bus.liveTrip.completedStopNames || []
      );

    bus.liveTrip.lat = numericLat;
    bus.liveTrip.lng = numericLng;
    bus.liveTrip.speedKmh = Math.max(0, Number(speedKmh) || 0);
    bus.liveTrip.heading = Number(heading) || 0;
    bus.liveTrip.accuracyMeters = accuracyMeters !== null ? Number(accuracyMeters) : null;
    bus.liveTrip.currentStopIndex = highestReachedIdx;
    bus.liveTrip.completedStopNames = updatedCompletedNames;
    bus.liveTrip.lastPingAt = new Date();
    await bus.save();

    broadcastBusUpdate(bus._id, {
      isLive: true,
      tripType: bus.liveTrip.tripType,
      lat: bus.liveTrip.lat,
      lng: bus.liveTrip.lng,
      speedKmh: bus.liveTrip.speedKmh,
      heading: bus.liveTrip.heading,
      lastPingAt: bus.liveTrip.lastPingAt,
      stopTimeline,
      nextStopIndex,
    });

    notifyApproachingStudents(bus, stopTimeline).catch(() => {});

    res.status(200).json({
      liveTrip: bus.liveTrip,
      stopTimeline,
      nextStopIndex,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.markStopReached = async (req, res) => {
  try {
    const { stopName, busId = null } = req.body;
    if (!stopName?.trim()) {
      return res.status(400).json({ message: "Stop name is required." });
    }
    const bus = await resolveTargetBusForDriver(req, busId);
    if (!bus) return res.status(404).json({ message: "Assigned bus not found." });
    if (!bus.liveTrip?.isLive) {
      return res.status(400).json({ message: "Start a trip first." });
    }

    const existing = bus.liveTrip.completedStopNames || [];
    if (!existing.some((n) => n.toLowerCase() === stopName.trim().toLowerCase())) {
      existing.push(stopName.trim());
    }

    const { updatedCompletedNames, highestReachedIdx, nextStopIndex, stopTimeline } =
      evaluateStopsAndEta(
        bus,
        bus.liveTrip.lat,
        bus.liveTrip.lng,
        bus.liveTrip.speedKmh,
        bus.liveTrip.tripType,
        existing
      );

    bus.liveTrip.completedStopNames = updatedCompletedNames;
    bus.liveTrip.currentStopIndex = highestReachedIdx;
    bus.liveTrip.lastPingAt = new Date();
    await bus.save();

    broadcastBusUpdate(bus._id, {
      isLive: true,
      tripType: bus.liveTrip.tripType,
      lat: bus.liveTrip.lat,
      lng: bus.liveTrip.lng,
      lastPingAt: bus.liveTrip.lastPingAt,
      stopTimeline,
      nextStopIndex,
    });

    notifyApproachingStudents(bus, stopTimeline).catch(() => {});

    res.status(200).json({ liveTrip: bus.liveTrip, stopTimeline, nextStopIndex });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.endBusTrip = async (req, res) => {
  try {
    const bus = await resolveTargetBusForDriver(req, req.body?.busId);
    if (!bus) return res.status(404).json({ message: "Assigned bus not found." });

    bus.liveTrip.isLive = false;
    bus.liveTrip.lat = null;
    bus.liveTrip.lng = null;
    bus.liveTrip.speedKmh = 0;
    bus.liveTrip.lastPingAt = new Date();
    await bus.save();

    broadcastBusUpdate(bus._id, { isLive: false });

    res.status(200).json({ message: "Trip ended cleanly", bus });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMyBusLiveStatus = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.user._id }).populate({
      path: "bus",
      populate: { path: "driver", select: "name phone" },
    });

    if (!student || !student.bus) {
      return res.status(200).json({ assigned: false, bus: null });
    }

    const bus = await expireStaleTripIfNeeded(student.bus);
    const live = bus.liveTrip || { isLive: false };
    const { stopTimeline, nextStopIndex } = evaluateStopsAndEta(
      bus,
      live.isLive ? live.lat : null,
      live.isLive ? live.lng : null,
      live.speedKmh || 0,
      live.tripType || "Pickup",
      live.completedStopNames || []
    );

    const myStopInfo =
      stopTimeline.find(
        (st) => st.stopName.toLowerCase() === String(student.busStop || "").toLowerCase()
      ) || null;

    const secondsSinceLastPing =
      live.isLive && live.lastPingAt
        ? Math.max(0, Math.round((Date.now() - new Date(live.lastPingAt).getTime()) / 1000))
        : null;

    res.status(200).json({
      assigned: true,
      bus: {
        _id: bus._id,
        busNumber: bus.busNumber,
        route: bus.route,
        driver: bus.driver,
        status: bus.status,
      },
      myStopName: student.busStop || "",
      myStopInfo,
      liveTrip: {
        isLive: Boolean(live.isLive),
        tripType: live.tripType || "Pickup",
        lat: live.isLive ? live.lat : null,
        lng: live.isLive ? live.lng : null,
        speedKmh: live.speedKmh || 0,
        lastPingAt: live.lastPingAt,
        startedAt: live.startedAt,
        secondsSinceLastPing,
        isSignalStale: secondsSinceLastPing !== null && secondsSinceLastPing > 45,
      },
      nextStopIndex,
      stopTimeline,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.streamMyBusEvents = async (req, res) => {
  try {
    let user = req.user;
    if (!user) {
      const rawToken =
        req.header("Authorization")?.replace("Bearer ", "") || String(req.query.token || "");
      if (!rawToken) return res.status(401).end();
      const decoded = jwt.verify(rawToken, process.env.JWT_SECRET);
      user = await User.findById(decoded.id);
      if (!user || user.role !== "Student") return res.status(403).end();
    }

    const student = await Student.findOne({ user: user._id }).select("bus");
    if (!student?.bus) {
      return res.status(404).end();
    }
    const busId = String(student.bus);

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write(`data: ${JSON.stringify({ connected: true })}\n\n`);

    if (!busSseClients.has(busId)) {
      busSseClients.set(busId, new Set());
    }
    busSseClients.get(busId).add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(keepAlive);
      const set = busSseClients.get(busId);
      if (set) set.delete(res);
    });
  } catch {
    res.status(500).end();
  }
};

exports.getAllFleetLiveStatus = async (req, res) => {
  try {
    const buses = await Bus.find().populate("driver", "name phone");
    const results = buses.map((bus) => {
      const live = bus.liveTrip || { isLive: false };
      const { stopTimeline, nextStopIndex } = evaluateStopsAndEta(
        bus,
        live.isLive ? live.lat : null,
        live.isLive ? live.lng : null,
        live.speedKmh || 0,
        live.tripType || "Pickup",
        live.completedStopNames || []
      );
      return {
        _id: bus._id,
        busNumber: bus.busNumber,
        route: bus.route,
        driver: bus.driver,
        status: bus.status,
        liveTrip: live,
        nextStopIndex,
        stopTimeline,
      };
    });
    res.status(200).json(results);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getVapidPublicKey = (req, res) => {
  res.status(200).json({ publicKey: process.env.VAPID_PUBLIC_KEY || "" });
};

exports.subscribeBusAlerts = async (req, res) => {
  try {
    const { subscription, alertDistanceMeters = 1000 } = req.body;
    if (!subscription?.endpoint) {
      return res.status(400).json({ message: "Valid push subscription is required." });
    }
    const student = await Student.findOne({ user: req.user._id }).select("_id");

    const saved = await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      {
        user: req.user._id,
        student: student?._id || null,
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.keys?.p256dh || "",
          auth: subscription.keys?.auth || "",
        },
        alertDistanceMeters: Math.min(5000, Math.max(200, Number(alertDistanceMeters) || 1000)),
      },
      { new: true, upsert: true }
    );

    res.status(200).json(saved);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.sendTestBusAlert = async (req, res) => {
  try {
    const wp = getConfiguredWebPush();
    if (!wp) {
      return res.status(503).json({ message: "Web Push VAPID keys are not configured on server." });
    }
    const subs = await PushSubscription.find({ user: req.user._id });
    if (subs.length === 0) {
      return res.status(400).json({
        message: "Tap 'Notify Me' first so this device is registered for push notifications.",
      });
    }

    let sent = 0;
    for (const sub of subs) {
      const payload = JSON.stringify({
        title: "Bus Tracker Alerts Active",
        body: `You will receive a lock-screen alert when your bus approaches within ${(
          (sub.alertDistanceMeters || 1000) / 1000
        ).toFixed(1)} km.`,
        url: "/student/bus-track",
        tag: "bus-test-alert",
      });
      try {
        await wp.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload);
        sent += 1;
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await PushSubscription.deleteOne({ _id: sub._id });
        }
      }
    }

    if (sent === 0) {
      return res.status(400).json({
        message: "Saved push subscription expired. Click 'Notify Me' again to refresh.",
      });
    }

    res.status(200).json({ message: "Test notification sent!", sent });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.haversineMeters = haversineMeters;
exports.getOrderedStops = getOrderedStops;
exports.computeEtaMinutes = computeEtaMinutes;
exports.evaluateStopsAndEta = evaluateStopsAndEta;

"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, Activity, Heart, Shield, CheckCircle, Phone, MapPin, Lock, Globe } from "lucide-react";
import { locationService, LocationResult } from "@/services/locationService";

const MiniMap = dynamic(() => import("@/components/Map"), { ssr: false });

type AppStatus = "IDLE" | "SENDING" | "DISPATCHED";

type PermState = "checking" | "prompt" | "granted" | "denied" | "unsupported";

export default function VictimView() {
  const [appStatus, setAppStatus] = useState<AppStatus>("IDLE");
  const [message, setMessage] = useState("Tap SOS in case of emergency");
  const [incidentData, setIncidentData] = useState<any>(null);
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locSource, setLocSource] = useState<"gps" | "network" | "ip" | "manual" | null>(null);
  const [permState, setPermState] = useState<PermState>("checking");
  const streamingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize layered location service
  useEffect(() => {
    // Proactively request permission status
    if (navigator.permissions) {
      navigator.permissions.query({ name: "geolocation" }).then((result) => {
        setPermState(result.state);
        result.onchange = () => setPermState(result.state);
      });
    } else {
      setPermState("prompt"); // Fallback assumption
    }

    // Start background GPS warming
    locationService.startWatching();

    // Subscribe to live updates
    locationService.onUpdate((loc: LocationResult) => {
      setLat(loc.latitude.toFixed(6));
      setLng(loc.longitude.toFixed(6));
      setAccuracy(Math.round(loc.accuracy));
      setLocSource(loc.source);
    });

    return () => {
      locationService.stopWatching();
      if (streamingIntervalRef.current) clearInterval(streamingIntervalRef.current);
    };
  }, []);


  const handleSOS = async () => {
    setAppStatus("SENDING");
    setMessage("Acquiring high-accuracy emergency location...");

    let latitude = parseFloat(lat);
    let longitude = parseFloat(lng);

    // If active coordinates aren't ready, forcefully get them via layered fallback
    if (!lat || !lng || isNaN(latitude) || isNaN(longitude)) {
      try {
        const bestLoc = await locationService.getForSOS();
        latitude = bestLoc.latitude;
        longitude = bestLoc.longitude;
        setLat(latitude.toFixed(6));
        setLng(longitude.toFixed(6));
        setAccuracy(Math.round(bestLoc.accuracy));
        setLocSource(bestLoc.source);
      } catch (err) {
        setAppStatus("IDLE");
        setMessage("⚠ Could not determine location. Please enter manually.");
        return;
      }
    }

    setMessage("Broadcasting SOS to all nearby centers...");

    try {
      const res = await fetch("/api/sos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ latitude, longitude, accuracy: accuracy || null }),
      });

      if (!res.ok) throw new Error("Server error");

      const data = await res.json();
      setIncidentData(data);
      setAppStatus("DISPATCHED");
      setMessage(data.aiDispatch?.patientAlert ?? "Emergency services notified. Help is on the way.");

      // Continuous 5-second streaming updates backend (as prescribed)
      streamingIntervalRef.current = setInterval(async () => {
        const activeLoc = await locationService.getForSOS();
        fetch("/api/incidents", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: data.incident.id,
            latitude: activeLoc.latitude,
            longitude: activeLoc.longitude,
            accuracy: activeLoc.accuracy,
          }),
        }).catch(console.error);
      }, 5000);
    } catch {
      setAppStatus("IDLE");
      setMessage("Connection failed. Please try again.");
    }
  };

  const btnColor =
    appStatus === "IDLE"
      ? "bg-red-600 hover:bg-red-500 shadow-red-600/40"
      : appStatus === "SENDING"
      ? "bg-blue-600 shadow-blue-600/40 animate-pulse"
      : "bg-green-700 shadow-green-600/40";

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-start overflow-y-auto py-10 px-4 gap-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-extrabold text-white flex items-center justify-center gap-2">
          <Activity className="w-7 h-7 text-red-500" /> RapidResponse
        </h1>
        <p className="text-slate-500 text-sm mt-1">AI-Powered Emergency SOS</p>
      </div>

      {/* Location Status Panel */}
      <div className="w-full max-w-md glass-panel rounded-2xl p-5 border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-400" /> Device Location
          </h2>
          {accuracy !== null && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full border flex items-center gap-1 ${
              locSource === "gps" ? "bg-green-500/20 text-green-400 border-green-500/30" :
              locSource === "network" ? "bg-blue-500/20 text-blue-400 border-blue-500/30" :
              locSource === "manual" ? "bg-orange-500/20 text-orange-400 border-orange-500/30" :
              "bg-purple-500/20 text-purple-400 border-purple-500/30" // IP
            }`}>
              {locSource === "gps" && <Lock className="w-2.5 h-2.5" />}
              {locSource === "network" && <Activity className="w-2.5 h-2.5" />}
              {locSource === "ip" && <Globe className="w-2.5 h-2.5" />}
              {locSource === "gps" ? "Live GPS" : locSource === "network" ? "Network" : locSource === "manual" ? "Manual" : "IP Estimate"}
              {locSource !== "manual" && ` · ±${accuracy}m`}
            </span>
          )}
        </div>

        {/* Checking */}
        {permState === "checking" && (
          <p className="text-slate-400 text-sm animate-pulse">⏳ Detecting device location...</p>
        )}

        {permState === "prompt" && (
          <div className="bg-blue-900/30 border border-blue-500/30 rounded-xl p-4 space-y-2">
            <p className="text-blue-300 font-semibold text-sm">📍 Allow Location Access</p>
            <p className="text-slate-400 text-xs leading-relaxed">
              Chrome is asking for your location. Look for the <strong className="text-white">location icon 📍</strong> in your browser's address bar and click <strong className="text-white">Allow</strong>.
            </p>
          </div>
        )}

        {/* Denied */}
        {permState === "denied" && (
          <div className="bg-red-900/20 border border-red-500/30 rounded-xl p-4 space-y-2">
            <p className="text-red-400 font-semibold text-sm">🚫 Location Blocked</p>
            <p className="text-slate-400 text-xs">To fix: Click the 🔒 lock in Chrome's address bar → <strong>Site Settings</strong> → set Location to <strong>Allow</strong> → refresh.</p>
            <p className="text-slate-500 text-xs mt-1">Or enter coordinates manually below ↓</p>
          </div>
        )}

        {/* Unsupported */}
        {permState === "unsupported" && (
          <p className="text-orange-400 text-sm">⚠ Geolocation not supported. Enter coordinates manually.</p>
        )}

        {/* Active location display */}
        {lat && lng && permState !== "checking" && (
          <div className={`border rounded-xl p-3 flex items-center justify-between ${
            locSource === "ip" ? "bg-purple-900/20 border-purple-500/20" : "bg-green-900/20 border-green-500/20"
          }`}>
            <div>
              <p className={`text-xs font-semibold ${locSource === "ip" ? "text-purple-400" : "text-green-400"}`}>
                {locSource === "ip" ? "⚠ Approximate Location (IP)" : "✅ Location Acquired"}
              </p>
              <p className="text-slate-300 text-xs mt-0.5 font-mono">{lat}, {lng}</p>
            </div>
            {locSource !== "manual" && <Activity className={`w-4 h-4 animate-pulse ${locSource === "ip" ? "text-purple-500" : "text-green-500"}`} />}
          </div>
        )}

        {/* Manual fallback */}
        {permState !== "granted" && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-[10px] text-slate-500 uppercase tracking-wider block mb-1">Latitude</label>
              <input
                type="number" step="any" value={lat}
                onChange={(e) => { setLat(e.target.value); setLocSource("manual"); setAccuracy(null); }}
                placeholder="22.8046"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 uppercase tracking-wider block mb-1">Longitude</label>
              <input
                type="number" step="any" value={lng}
                onChange={(e) => { setLng(e.target.value); setLocSource("manual"); setAccuracy(null); }}
                placeholder="86.2029"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* SOS Button */}
      <button
        onClick={handleSOS}
        disabled={appStatus === "SENDING"}
        className={`w-52 h-52 rounded-full flex flex-col items-center justify-center text-white font-black text-3xl border-4 border-white/10 shadow-2xl transition-all duration-300 ${btnColor} ${appStatus === "SENDING" ? "cursor-not-allowed" : "hover:scale-105 active:scale-95"}`}
      >
        <AlertCircle className="w-14 h-14 mb-2" />
        {appStatus === "IDLE" ? "SOS" : appStatus === "SENDING" ? "..." : "ACTIVE"}
      </button>

      {/* Status message */}
      <div className="w-full max-w-md glass-panel rounded-xl px-5 py-4 border border-slate-800 flex items-center gap-3">
        {appStatus === "SENDING" && <Activity className="w-4 h-4 text-blue-400 animate-pulse shrink-0" />}
        {appStatus === "DISPATCHED" && <Shield className="w-4 h-4 text-green-400 shrink-0" />}
        <p className="text-slate-200 text-sm">{message}</p>
      </div>

      {/* Live mini-map */}
      {lat && lng && appStatus !== "IDLE" && (
        <div className="w-full max-w-md h-48 rounded-2xl overflow-hidden border border-slate-800 relative">
          <div className="absolute top-2 left-2 z-[100] bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping" /> LIVE
          </div>
          <MiniMap
            incidents={[{ id: "victim", latitude: parseFloat(lat), longitude: parseFloat(lng), status: "Live Tracking" }]}
            hospitals={incidentData?.notifiedHospitals || []}
            height="100%"
          />
        </div>
      )}

      {/* AI Dispatch Panel */}
      {incidentData?.aiDispatch && (
        <div className="w-full max-w-md space-y-3">
          <div className={`p-3 rounded-2xl border flex items-center justify-between ${
            incidentData.aiDispatch.severity === "CRITICAL" ? "bg-red-900/30 border-red-500/40"
            : incidentData.aiDispatch.severity === "HIGH" ? "bg-orange-900/30 border-orange-500/40"
            : "bg-yellow-900/20 border-yellow-500/30"
          }`}>
            <span className="text-white text-sm font-bold">🤖 Gemini AI Dispatch</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
              incidentData.aiDispatch.severity === "CRITICAL" ? "bg-red-500 text-white"
              : incidentData.aiDispatch.severity === "HIGH" ? "bg-orange-500 text-white"
              : "bg-yellow-400 text-black"
            }`}>{incidentData.aiDispatch.severity}</span>
          </div>

          <div className="glass-panel p-4 rounded-2xl border-l-4 border-l-green-500 space-y-1">
            <p className="text-green-400 text-[10px] font-bold uppercase">📋 Patient Update</p>
            <p className="text-slate-200 text-sm">{incidentData.aiDispatch.patientAlert}</p>
            <p className="text-slate-400 text-xs">🏥 {incidentData.aiDispatch.recommendedHospital}</p>
            <p className="text-slate-400 text-xs">⏱ ETA: <strong className="text-white">{incidentData.aiDispatch.estimatedResponseMinutes} mins</strong></p>
          </div>

          <div className="glass-panel p-4 rounded-2xl border border-blue-500/20">
            <p className="text-blue-400 text-[10px] font-bold uppercase flex items-center gap-1 mb-2">
              <Phone className="w-3 h-3" /> ICE SMS Sent
            </p>
            <p className="text-slate-400 text-xs italic">"{incidentData.aiDispatch.iceSmsMessage}"</p>
          </div>

          {incidentData.notifiedHospitals?.length > 0 && (
            <div className="glass-panel p-4 rounded-2xl border-l-4 border-l-blue-500">
              <p className="text-blue-400 text-[10px] font-bold uppercase flex items-center gap-1 mb-2">
                <Heart className="w-3 h-3 fill-current" /> {incidentData.notifiedHospitals.length} Facilities Notified
              </p>
              {incidentData.notifiedHospitals.slice(0, 4).map((h: any) => (
                <div key={h.id} className="flex justify-between items-center text-xs text-slate-300 py-1.5 border-b border-white/5 last:border-0">
                  <span>{h.name}</span>
                  <span className="text-green-400 flex items-center gap-0.5"><CheckCircle className="w-3 h-3" /> sent</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

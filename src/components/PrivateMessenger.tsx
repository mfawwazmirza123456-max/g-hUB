import { useEffect, useRef, useState } from "react";
import {
  Lock,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  ShieldCheck,
  Video,
  VideoOff,
} from "lucide-react";
import { applyCanvasFilter, FILTER_PRESETS, FilterPresetId } from "../lib/videoFilters";
import { playRingPulse, playSuccessChime } from "../lib/soundFx";

interface ThreadItem {
  id: string;
  participants: string[];
  targetPhone: string;
  targetLabel: string;
  lastMessage: string;
}

interface ChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
}

interface CallDoc {
  id: string;
  callerId: string;
  participants: string[];
  calleePhone: string;
  mode: "video" | "audio";
  filterId: FilterPresetId;
  status: "ringing" | "active" | "ended";
  offerSdp?: string;
  answerSdp?: string;
}

function getOrCreateClientId(): string {
  const existing = localStorage.getItem("ghub_client_id");
  if (existing) return existing;
  const generated = `guest_${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem("ghub_client_id", generated);
  return generated;
}

function getOrCreateDefaultPhone(): string {
  const existing = localStorage.getItem("ghub_my_phone");
  if (existing) return existing;
  const suffix = String(1000 + Math.floor(Math.random() * 8999));
  const phone = `+1 (555) 014-${suffix}`;
  localStorage.setItem("ghub_my_phone", phone);
  return phone;
}

function normalizeDigits(phone: string) {
  return phone.replace(/[^0-9]/g, "");
}

function isValidPhoneFormat(phone: string) {
  return /^[0-9+\-() ]{7,20}$/.test(phone.trim());
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export function PrivateMessenger() {
  const [clientId] = useState<string>(getOrCreateClientId);
  const [myPhone, setMyPhone] = useState<string>(getOrCreateDefaultPhone);
  const [phoneInput, setPhoneInput] = useState<string>(getOrCreateDefaultPhone);
  const [displayName, setDisplayName] = useState<string>(
    () => localStorage.getItem("ghub_display_name") || "Studio Guest"
  );
  const [phoneSavedMsg, setPhoneSavedMsg] = useState("");
  const [dialPhone, setDialPhone] = useState("+1 (555) 010-2026");
  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [msgText, setMsgText] = useState("");
  const [sending, setSending] = useState(false);
  const [statusError, setStatusError] = useState("");

  // Calling + Video Filter state
  const [activeCall, setActiveCall] = useState<CallDoc | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallDoc | null>(null);
  const [callFilter, setCallFilter] = useState<FilterPresetId>("anime-cel");
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [callElapsed, setCallElapsed] = useState(0);

  const rawVideoRef = useRef<HTMLVideoElement | null>(null);
  const filteredCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const addedIceIdsRef = useRef<Set<string>>(new Set());
  const callFilterRef = useRef<FilterPresetId>(callFilter);
  callFilterRef.current = callFilter;

  // Register device phone automatically on mount with zero login
  useEffect(() => {
    fetch("/api/messenger/claim-phone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, phone: myPhone, displayName }),
    }).catch(() => {});
  }, [clientId, myPhone, displayName]);

  // Poll threads
  useEffect(() => {
    const fetchThreads = async () => {
      try {
        const res = await fetch(`/api/messenger/threads?clientId=${encodeURIComponent(clientId)}`);
        const data = await res.json();
        if (res.ok && Array.isArray(data.threads)) {
          setThreads(data.threads);
          if (!activeThreadId && data.threads.length > 0) {
            setActiveThreadId(data.threads[0].id);
          }
        }
      } catch {
        // ignore transient network glitches
      }
    };
    fetchThreads();
    const id = setInterval(fetchThreads, 1800);
    return () => clearInterval(id);
  }, [clientId, activeThreadId]);

  // Poll messages in active thread
  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      return;
    }
    const fetchMsgs = async () => {
      try {
        const res = await fetch(
          `/api/messenger/threads/${encodeURIComponent(activeThreadId)}/messages?clientId=${encodeURIComponent(clientId)}`
        );
        const data = await res.json();
        if (res.ok && Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      } catch {
        // ignore
      }
    };
    fetchMsgs();
    const id = setInterval(fetchMsgs, 1200);
    return () => clearInterval(id);
  }, [clientId, activeThreadId]);

  // Poll incoming/active WebRTC calls & ICE candidates
  useEffect(() => {
    const pollCalls = async () => {
      try {
        const res = await fetch(`/api/calls?clientId=${encodeURIComponent(clientId)}`);
        const data = await res.json();
        if (!res.ok || !Array.isArray(data.calls)) return;

        for (const item of data.calls as CallDoc[]) {
          if (item.status === "ringing" && item.callerId !== clientId && !activeCall) {
            setIncomingCall(item);
            playRingPulse();
          }
          if (activeCall && item.id === activeCall.id) {
            setActiveCall(item);
            if (
              item.status === "active" &&
              item.answerSdp &&
              pcRef.current &&
              !pcRef.current.currentRemoteDescription
            ) {
              pcRef.current
                .setRemoteDescription(new RTCSessionDescription(JSON.parse(item.answerSdp)))
                .catch(() => {});
            }
            if (item.status === "ended") {
              cleanupCallMedia();
              setActiveCall(null);
            } else if (pcRef.current) {
              const iceRes = await fetch(
                `/api/calls/${encodeURIComponent(item.id)}/candidates?clientId=${encodeURIComponent(clientId)}`
              );
              const iceData = await iceRes.json();
              if (iceRes.ok && Array.isArray(iceData.candidates)) {
                for (const c of iceData.candidates) {
                  if (!addedIceIdsRef.current.has(c.id)) {
                    addedIceIdsRef.current.add(c.id);
                    pcRef.current
                      .addIceCandidate(
                        new RTCIceCandidate({
                          candidate: c.candidate,
                          sdpMid: c.sdpMid,
                          sdpMLineIndex: c.sdpMLineIndex,
                        })
                      )
                      .catch(() => {});
                  }
                }
              }
            }
          }
        }
      } catch {
        // ignore
      }
    };
    const id = setInterval(pollCalls, 1200);
    return () => clearInterval(id);
  }, [clientId, activeCall]);

  // Call timer
  useEffect(() => {
    if (!activeCall) {
      setCallElapsed(0);
      return;
    }
    const id = setInterval(() => setCallElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [activeCall]);

  // Canvas real-time video filter pipeline for active video call
  useEffect(() => {
    if (!activeCall || activeCall.mode !== "video") return;
    const canvas = filteredCanvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx) return;

    canvas.width = 480;
    canvas.height = 360;
    let raf = 0;
    const render = (t: number) => {
      const vid = rawVideoRef.current;
      if (vid && vid.readyState >= 2 && !camOff) {
        ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
        const preset =
          FILTER_PRESETS.find((p) => p.id === callFilterRef.current) || FILTER_PRESETS[0];
        applyCanvasFilter(
          ctx,
          canvas.width,
          canvas.height,
          { preset: preset.id, ...preset.defaults },
          t
        );
      } else {
        ctx.fillStyle = "#121722";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "500 14px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(camOff ? "Camera Muted" : "Filtered Camera Ready", 145, 184);
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [activeCall, camOff]);

  const cleanupCallMedia = () => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
    addedIceIdsRef.current.clear();
  };

  useEffect(() => {
    return () => cleanupCallMedia();
  }, []);

  const handleSaveMyPhone = async () => {
    setStatusError("");
    setPhoneSavedMsg("");
    const clean = phoneInput.trim();
    if (!isValidPhoneFormat(clean)) {
      setStatusError("Enter a valid phone number (7–20 digits/symbols, e.g. +1 555 234 5678).");
      return;
    }
    try {
      const res = await fetch("/api/messenger/claim-phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, phone: clean, displayName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to update line.");
      localStorage.setItem("ghub_my_phone", clean);
      localStorage.setItem("ghub_display_name", displayName);
      setMyPhone(clean);
      setPhoneSavedMsg(`Private line active: ${clean}`);
      playSuccessChime();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Failed to save phone number.");
    }
  };

  const handleStartThread = async () => {
    setStatusError("");
    const target = dialPhone.trim();
    if (!isValidPhoneFormat(target)) {
      setStatusError("Enter a valid recipient phone number (7–20 characters).");
      return;
    }
    try {
      const res = await fetch("/api/messenger/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, targetPhone: target }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to open thread.");
      setThreads((prev) => {
        const exists = prev.some((t) => t.id === data.thread.id);
        return exists ? prev : [data.thread, ...prev];
      });
      setActiveThreadId(data.thread.id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Unable to start thread.");
    }
  };

  const handleSendMessage = async () => {
    if (!activeThreadId || !msgText.trim()) return;
    const body = msgText.trim().slice(0, 2000);
    setMsgText("");
    setSending(true);
    try {
      const res = await fetch(
        `/api/messenger/threads/${encodeURIComponent(activeThreadId)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId, senderName: displayName, body }),
        }
      );
      const data = await res.json();
      if (res.ok && data.message) {
        setMessages((prev) => [...prev, data.message]);
      }

      const activeThread = threads.find((t) => t.id === activeThreadId);
      if (
        activeThread &&
        activeThread.participants.length === 1 &&
        normalizeDigits(activeThread.targetPhone) === "15550102026"
      ) {
        const aiRes = await fetch("/api/ai/demo-reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contactName: "Maya", message: body }),
        });
        const aiData = await aiRes.json();
        if (aiRes.ok && aiData.reply) {
          const replyRes = await fetch(
            `/api/messenger/threads/${encodeURIComponent(activeThreadId)}/messages`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                clientId,
                senderName: "Maya (Studio Line)",
                body: String(aiData.reply).slice(0, 2000),
              }),
            }
          );
          const replyData = await replyRes.json();
          if (replyRes.ok && replyData.message) {
            setMessages((prev) => [...prev, replyData.message]);
          }
        }
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  const startPrivateCall = async (mode: "video" | "audio") => {
    setStatusError("");
    const target = (threads.find((t) => t.id === activeThreadId)?.targetPhone || dialPhone).trim();
    if (!isValidPhoneFormat(target)) {
      setStatusError("Enter a valid phone number before calling.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: mode === "video",
        audio: true,
      });
      localStreamRef.current = stream;
      if (rawVideoRef.current && mode === "video") {
        rawVideoRef.current.srcObject = stream;
        rawVideoRef.current.play().catch(() => {});
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      if (mode === "video" && filteredCanvasRef.current) {
        const canvasStream = filteredCanvasRef.current.captureStream(24);
        canvasStream.getVideoTracks().forEach((track) => pc.addTrack(track, canvasStream));
      }
      stream.getAudioTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (ev) => {
        if (remoteVideoRef.current && ev.streams[0]) {
          remoteVideoRef.current.srcObject = ev.streams[0];
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const res = await fetch("/api/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callerId: clientId,
          calleePhone: target,
          mode,
          filterId: callFilter,
          offerSdp: JSON.stringify(offer),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to place call.");

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          fetch(`/api/calls/${encodeURIComponent(data.call.id)}/candidates`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              clientId,
              candidate: ev.candidate.candidate,
              sdpMid: ev.candidate.sdpMid ?? "",
              sdpMLineIndex: ev.candidate.sdpMLineIndex ?? 0,
            }),
          }).catch(() => {});
        }
      };

      setActiveCall(data.call);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : "Camera/microphone permission is required for calls."
      );
    }
  };

  const acceptIncomingCall = async () => {
    if (!incomingCall) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: incomingCall.mode === "video",
        audio: true,
      });
      localStreamRef.current = stream;
      if (rawVideoRef.current && incomingCall.mode === "video") {
        rawVideoRef.current.srcObject = stream;
        rawVideoRef.current.play().catch(() => {});
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      pc.ontrack = (ev) => {
        if (remoteVideoRef.current && ev.streams[0]) {
          remoteVideoRef.current.srcObject = ev.streams[0];
        }
      };

      if (incomingCall.offerSdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(incomingCall.offerSdp)));
      }
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          fetch(`/api/calls/${encodeURIComponent(incomingCall.id)}/candidates`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              clientId,
              candidate: ev.candidate.candidate,
              sdpMid: ev.candidate.sdpMid ?? "",
              sdpMLineIndex: ev.candidate.sdpMLineIndex ?? 0,
            }),
          }).catch(() => {});
        }
      };

      const res = await fetch(`/api/calls/${encodeURIComponent(incomingCall.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          status: "active",
          answerSdp: JSON.stringify(answer),
        }),
      });
      const data = await res.json();
      setActiveCall(data.call || { ...incomingCall, status: "active" });
      setIncomingCall(null);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Unable to answer call.");
    }
  };

  const endActiveCall = async () => {
    if (activeCall) {
      fetch(`/api/calls/${encodeURIComponent(activeCall.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, status: "ended" }),
      }).catch(() => {});
    }
    cleanupCallMedia();
    setActiveCall(null);
  };

  const toggleMic = () => {
    const next = !micMuted;
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
    setMicMuted(next);
  };

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Private Messenger &amp; Video Calls</h1>
          <p className="text-sm text-slate-400">
            Instant private messaging to any phone number and peer-to-peer calling with live video filters — no sign-in required.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-emerald-400">
          <ShieldCheck className="w-4 h-4" />
          Direct Private Line Active
        </div>
      </div>

      {/* Incoming Call Banner */}
      {incomingCall && !activeCall && (
        <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-emerald-300">Incoming Private {incomingCall.mode} Call</p>
            <p className="text-base font-semibold text-white">{incomingCall.calleePhone}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={acceptIncomingCall} className="px-4 py-2 text-xs font-semibold bg-emerald-400 text-slate-950 rounded-lg">
              Answer Call
            </button>
            <button
              onClick={async () => {
                await fetch(`/api/calls/${encodeURIComponent(incomingCall.id)}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ clientId, status: "ended" }),
                });
                setIncomingCall(null);
              }}
              className="px-4 py-2 text-xs font-medium bg-rose-500/20 text-rose-300 rounded-lg"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Active Filtered Call Stage */}
      {activeCall && (
        <div className="bg-[#121722] border border-amber-400/50 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-amber-400">
                {activeCall.status === "ringing" ? "Ringing..." : "Live Filtered Call"} ·{" "}
                {Math.floor(callElapsed / 60)}:{String(callElapsed % 60).padStart(2, "0")}
              </p>
              <h2 className="text-lg font-semibold text-white">{activeCall.calleePhone}</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {FILTER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setCallFilter(preset.id)}
                  className={`px-2.5 py-1 text-xs rounded-md border ${
                    callFilter === preset.id
                      ? "bg-amber-400 text-slate-950 border-amber-400 font-medium"
                      : "bg-[#0B0E14] border-slate-800 text-slate-300"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <video ref={rawVideoRef} muted playsInline className="hidden" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#0B0E14] rounded-xl overflow-hidden border border-slate-800 relative">
              <canvas ref={filteredCanvasRef} className="w-full aspect-video object-cover" />
              <span className="absolute bottom-2 left-3 text-xs text-slate-200 bg-black/60 px-2 py-0.5 rounded">
                You ({callFilter})
              </span>
            </div>
            <div className="bg-[#0B0E14] rounded-xl overflow-hidden border border-slate-800 relative flex items-center justify-center aspect-video">
              <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <img
                  src="/src/assets/images/avatar_contact_maya_1796798770944.jpg"
                  alt="Remote participant avatar"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border border-slate-700"
                />
                <p className="text-xs text-slate-300 mt-2">{activeCall.calleePhone}</p>
              </div>
            </div>
          </div>

          <div className="flex justify-center gap-3">
            <button onClick={toggleMic} className="p-3 rounded-full bg-slate-800 hover:bg-slate-700 text-white" aria-label="Toggle microphone">
              {micMuted ? <MicOff className="w-4 h-4 text-rose-400" /> : <Mic className="w-4 h-4" />}
            </button>
            {activeCall.mode === "video" && (
              <button onClick={() => setCamOff((c) => !c)} className="p-3 rounded-full bg-slate-800 hover:bg-slate-700 text-white" aria-label="Toggle camera">
                {camOff ? <VideoOff className="w-4 h-4 text-rose-400" /> : <Video className="w-4 h-4" />}
              </button>
            )}
            <button onClick={endActiveCall} className="px-5 py-2.5 rounded-full bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold inline-flex items-center gap-1.5">
              <PhoneOff className="w-4 h-4" />
              End Call
            </button>
          </div>
        </div>
      )}

      {/* Main 2-Column Messenger + Phone Setup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-4">
          {/* My Phone Line */}
          <div className="bg-[#121722] border border-slate-800/90 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-semibold text-white">Your Private Phone Line</p>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your display name"
              className="w-full bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
            />
            <div className="flex gap-2">
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="flex-1 bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
              />
              <button
                onClick={handleSaveMyPhone}
                className="px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-lg whitespace-nowrap"
              >
                Update
              </button>
            </div>
            {phoneSavedMsg && <p className="text-xs text-emerald-400">{phoneSavedMsg}</p>}
          </div>

          {/* Dial / Message Any Phone Number */}
          <div className="bg-[#121722] border border-slate-800/90 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-semibold text-white">Message or Call Any Number</p>
            <input
              type="tel"
              value={dialPhone}
              onChange={(e) => setDialPhone(e.target.value)}
              placeholder="+1 (555) 010-2026"
              className="w-full bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={handleStartThread}
                className="py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg"
              >
                Message
              </button>
              <button
                onClick={() => startPrivateCall("audio")}
                className="py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-lg inline-flex items-center justify-center gap-1"
              >
                <Phone className="w-3.5 h-3.5" />
                Audio
              </button>
              <button
                onClick={() => startPrivateCall("video")}
                className="py-2 text-xs font-medium bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg inline-flex items-center justify-center gap-1"
              >
                <Video className="w-3.5 h-3.5" />
                Video
              </button>
            </div>
            {statusError && <p className="text-xs text-rose-400">{statusError}</p>}
          </div>

          {/* Active Threads List */}
          <div className="bg-[#121722] border border-slate-800/90 rounded-2xl p-4 space-y-2">
            <p className="text-xs text-slate-400">Conversations ({threads.length})</p>
            {threads.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Click Message above to open your first private phone thread.
              </p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveThreadId(t.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    activeThreadId === t.id
                      ? "bg-amber-400/10 border-amber-400/60"
                      : "bg-[#0B0E14] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <p className="text-xs font-semibold text-white truncate">{t.targetLabel}</p>
                  <p className="text-xs text-slate-400 truncate mt-0.5">{t.lastMessage}</p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Message Thread Viewport */}
        <div className="lg:col-span-8 bg-[#121722] border border-slate-800/90 rounded-2xl p-5 flex flex-col h-[560px]">
          {activeThread ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                <div>
                  <h3 className="text-base font-semibold text-white">{activeThread.targetLabel}</h3>
                  <p className="text-xs text-slate-400 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3 text-emerald-400" />
                    Private Channel · {activeThread.targetPhone}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => startPrivateCall("audio")}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Voice Call
                  </button>
                  <button
                    onClick={() => startPrivateCall("video")}
                    className="px-3 py-1.5 text-xs font-semibold bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Video className="w-3.5 h-3.5" />
                    Filtered Video Call
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto py-4 space-y-3">
                {messages.map((m) => {
                  const mine = m.senderId === clientId && !m.senderName.includes("Maya");
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                      <span className="text-[11px] text-slate-500 mb-1">{m.senderName}</span>
                      <div
                        className={`max-w-md px-3.5 py-2.5 rounded-xl text-sm ${
                          mine
                            ? "bg-amber-400 text-slate-950"
                            : "bg-[#0B0E14] border border-slate-800 text-slate-100"
                        }`}
                      >
                        {m.body}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex gap-2">
                <input
                  type="text"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                  placeholder="Write a private message..."
                  className="flex-1 bg-[#0B0E14] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  onClick={handleSendMessage}
                  disabled={sending || !msgText.trim()}
                  className="px-4 py-2.5 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-2">
              <Phone className="w-8 h-8 text-slate-600" />
              <p className="text-sm text-slate-300">Select a conversation or dial any phone number</p>
              <p className="text-xs text-slate-500 max-w-sm">
                Your private phone line ({myPhone}) is ready right away. Message or call Maya Studio Line (+1 555 010-2026) or connect directly with another G Hub user by phone number.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

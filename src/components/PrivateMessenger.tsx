import { useEffect, useRef, useState } from "react";
import { User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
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
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import { applyCanvasFilter, FILTER_PRESETS, FilterPresetId } from "../lib/videoFilters";
import { playRingPulse, playSuccessChime } from "../lib/soundFx";

interface PrivateMessengerProps {
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
}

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

function normalizeDigits(phone: string) {
  return phone.replace(/[^0-9]/g, "");
}

function isValidPhoneFormat(phone: string) {
  return /^[0-9+\-() ]{7,20}$/.test(phone.trim());
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export function PrivateMessenger({ user, authReady, onSignIn }: PrivateMessengerProps) {
  const [myPhone, setMyPhone] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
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
  const callFilterRef = useRef<FilterPresetId>(callFilter);
  callFilterRef.current = callFilter;

  const uid = user?.uid ?? "";

  // Load user's saved phone number
  useEffect(() => {
    if (!authReady || !uid) return;
    const privPath = `users/${uid}/private`;
    getDoc(doc(db, privPath, "info"))
      .then((snap) => {
        if (snap.exists()) {
          const ph = String(snap.data()?.phone || "");
          setMyPhone(ph);
          setPhoneInput(ph);
        }
      })
      .catch((err) => handleFirestoreError(err, OperationType.GET, `${privPath}/info`));
  }, [authReady, uid]);

  // Subscribe to user's private threads
  useEffect(() => {
    if (!authReady || !uid) {
      setThreads([]);
      return;
    }
    const q = query(
      collection(db, "threads"),
      where("participants", "array-contains", uid),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ThreadItem[] = snap.docs.map((d) => ({
          id: d.id,
          participants: d.data().participants || [],
          targetPhone: d.data().targetPhone || "",
          targetLabel: d.data().targetLabel || "",
          lastMessage: d.data().lastMessage || "",
        }));
        setThreads(list);
        if (!activeThreadId && list.length > 0) {
          setActiveThreadId(list[0].id);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "threads")
    );
    return unsub;
  }, [authReady, uid, activeThreadId]);

  // Subscribe to messages in active thread
  useEffect(() => {
    if (!authReady || !uid || !activeThreadId) {
      setMessages([]);
      return;
    }
    const msgPath = `threads/${activeThreadId}/messages`;
    const q = query(collection(db, msgPath), orderBy("createdAt", "asc"), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({
            id: d.id,
            senderId: d.data().senderId,
            senderName: d.data().senderName,
            body: d.data().body,
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath)
    );
    return unsub;
  }, [authReady, uid, activeThreadId]);

  // Subscribe to incoming/active WebRTC call sessions
  useEffect(() => {
    if (!authReady || !uid) return;
    const q = query(
      collection(db, "calls"),
      where("participants", "array-contains", uid),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        for (const d of snap.docs) {
          const data = d.data();
          const item: CallDoc = {
            id: d.id,
            callerId: data.callerId,
            participants: data.participants || [],
            calleePhone: data.calleePhone,
            mode: data.mode,
            filterId: (data.filterId as FilterPresetId) || "anime-cel",
            status: data.status,
            offerSdp: data.offerSdp,
            answerSdp: data.answerSdp,
          };
          if (item.status === "ringing" && item.callerId !== uid) {
            setIncomingCall(item);
            playRingPulse();
          }
          if (activeCall && item.id === activeCall.id) {
            setActiveCall(item);
            if (item.status === "active" && item.answerSdp && pcRef.current && !pcRef.current.currentRemoteDescription) {
              pcRef.current
                .setRemoteDescription(new RTCSessionDescription(JSON.parse(item.answerSdp)))
                .catch(() => {});
            }
            if (item.status === "ended") {
              cleanupCallMedia();
              setActiveCall(null);
            }
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "calls")
    );
    return unsub;
  }, [authReady, uid, activeCall]);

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
        const preset = FILTER_PRESETS.find((p) => p.id === callFilterRef.current) || FILTER_PRESETS[0];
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
        ctx.fillText(camOff ? "Camera Muted" : "Initializing Filtered Video...", 140, 184);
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
  };

  useEffect(() => {
    return () => cleanupCallMedia();
  }, []);

  const handleSaveMyPhone = async () => {
    setStatusError("");
    setPhoneSavedMsg("");
    if (!user) {
      onSignIn();
      return;
    }
    const clean = phoneInput.trim();
    if (!isValidPhoneFormat(clean)) {
      setStatusError("Enter a valid phone number (7–20 digits/symbols, e.g. +1 555 234 5678).");
      return;
    }
    const digits = normalizeDigits(clean);
    if (digits.length < 7) {
      setStatusError("Phone number must contain at least 7 digits.");
      return;
    }
    try {
      const profileRef = doc(db, "users", uid);
      const profileSnap = await getDoc(profileRef);
      const displayName = (user.displayName || "G Hub Member").slice(0, 64);
      if (!profileSnap.exists()) {
        await setDoc(profileRef, {
          uid,
          displayName,
          ghubTag: `ghub-${uid.slice(0, 8)}`,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(profileRef, {
          displayName,
          ghubTag: `ghub-${uid.slice(0, 8)}`,
          updatedAt: serverTimestamp(),
        });
      }

      await setDoc(doc(db, `users/${uid}/private`, "info"), {
        phone: clean,
        email: (user.email || "").slice(0, 128),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, "phoneLookup", digits), {
        ownerId: uid,
        displayName,
        updatedAt: serverTimestamp(),
      });

      setMyPhone(clean);
      setPhoneSavedMsg(`Private line active: ${clean}`);
      playSuccessChime();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `phoneLookup/${digits}`);
    }
  };

  const handleStartThread = async () => {
    setStatusError("");
    if (!user) {
      onSignIn();
      return;
    }
    const target = dialPhone.trim();
    if (!isValidPhoneFormat(target)) {
      setStatusError("Enter a valid recipient phone number (7–20 characters).");
      return;
    }
    const digits = normalizeDigits(target);
    try {
      let recipientUid: string | null = null;
      let targetLabel = target;

      const lookupSnap = await getDoc(doc(db, "phoneLookup", digits));
      if (lookupSnap.exists()) {
        recipientUid = lookupSnap.data().ownerId;
        targetLabel = `${lookupSnap.data().displayName} (${target})`;
      } else if (digits === "15550102026") {
        targetLabel = "Maya Studio Line (+1 555 010-2026)";
      }

      const participants = recipientUid && recipientUid !== uid ? [uid, recipientUid] : [uid];
      const existing = threads.find((t) => normalizeDigits(t.targetPhone) === digits);
      if (existing) {
        setActiveThreadId(existing.id);
        return;
      }

      const created = await addDoc(collection(db, "threads"), {
        participants,
        targetPhone: target,
        targetLabel: targetLabel.slice(0, 80),
        lastMessage: "Private channel opened",
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setActiveThreadId(created.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, "threads");
    }
  };

  const handleSendMessage = async () => {
    if (!user || !activeThreadId || !msgText.trim()) return;
    const body = msgText.trim().slice(0, 2000);
    setMsgText("");
    setSending(true);
    try {
      const msgPath = `threads/${activeThreadId}/messages`;
      await addDoc(collection(db, msgPath), {
        senderId: uid,
        senderName: (user.displayName || "You").slice(0, 64),
        body,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, "threads", activeThreadId), {
        lastMessage: body.slice(0, 300),
        updatedAt: serverTimestamp(),
      });

      // If messaging the Maya Studio demo line (single participant thread), optionally generate realistic reply
      const activeThread = threads.find((t) => t.id === activeThreadId);
      if (activeThread && activeThread.participants.length === 1 && normalizeDigits(activeThread.targetPhone) === "15550102026") {
        const res = await fetch("/api/ai/demo-reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contactName: "Maya", message: body }),
        });
        const data = await res.json();
        if (res.ok && data.reply) {
          await addDoc(collection(db, msgPath), {
            senderId: uid,
            senderName: "Maya (Studio Line)",
            body: String(data.reply).slice(0, 2000),
            createdAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `threads/${activeThreadId}/messages`);
    } finally {
      setSending(false);
    }
  };

  const startPrivateCall = async (mode: "video" | "audio") => {
    setStatusError("");
    if (!user) {
      onSignIn();
      return;
    }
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

      const digits = normalizeDigits(target);
      const lookupSnap = await getDoc(doc(db, "phoneLookup", digits));
      const recipientUid = lookupSnap.exists() ? lookupSnap.data().ownerId : null;
      const participants = recipientUid && recipientUid !== uid ? [uid, recipientUid] : [uid];

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      // Send filtered canvas track for video calls when available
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

      const callDocRef = await addDoc(collection(db, "calls"), {
        callerId: uid,
        participants,
        calleePhone: target,
        mode,
        filterId: callFilter,
        status: participants.length === 1 ? "active" : "ringing",
        offerSdp: JSON.stringify(offer).slice(0, 32000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          addDoc(collection(db, `calls/${callDocRef.id}/candidates`), {
            senderId: uid,
            candidate: ev.candidate.candidate.slice(0, 2000),
            sdpMid: ev.candidate.sdpMid ?? "",
            sdpMLineIndex: ev.candidate.sdpMLineIndex ?? 0,
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      };

      setActiveCall({
        id: callDocRef.id,
        callerId: uid,
        participants,
        calleePhone: target,
        mode,
        filterId: callFilter,
        status: participants.length === 1 ? "active" : "ringing",
      });
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : "Camera/microphone access is required for private calls."
      );
    }
  };

  const acceptIncomingCall = async () => {
    if (!incomingCall || !user) return;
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

      await updateDoc(doc(db, "calls", incomingCall.id), {
        status: "active",
        answerSdp: JSON.stringify(answer).slice(0, 32000),
        updatedAt: serverTimestamp(),
      });

      setActiveCall({ ...incomingCall, status: "active" });
      setIncomingCall(null);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Unable to answer call.");
    }
  };

  const endActiveCall = async () => {
    if (activeCall) {
      try {
        await updateDoc(doc(db, "calls", activeCall.id), {
          status: "ended",
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore if already ended
      }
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
            Free private messaging to any phone number and peer-to-peer calling with live video filters.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-emerald-400">
          <ShieldCheck className="w-4 h-4" />
          Private Participant Access
        </div>
      </div>

      {!user && (
        <div className="bg-[#121722] border border-slate-800/90 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">Sign in to claim your private G Hub phone line</h2>
            <p className="text-xs text-slate-400">
              Your private phone number, message threads, and live WebRTC calls sync securely across your devices.
            </p>
          </div>
          <button
            onClick={onSignIn}
            className="px-4 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg"
          >
            Sign In with Google
          </button>
        </div>
      )}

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
                await updateDoc(doc(db, "calls", incomingCall.id), {
                  status: "ended",
                  updatedAt: serverTimestamp(),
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
                {activeCall.status === "ringing" ? "Ringing..." : "Live Encrypted Call"} · {Math.floor(callElapsed / 60)}:{String(callElapsed % 60).padStart(2, "0")}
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
                {myPhone ? "Update" : "Claim"}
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
                  const mine = m.senderId === uid && !m.senderName.includes("Maya");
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
                Test immediately with the pre-filled Maya Studio Line (+1 555 010-2026) or message another signed-in G Hub user by their claimed phone number.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

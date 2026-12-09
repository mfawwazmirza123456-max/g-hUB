import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Download,
  Film,
  Image as ImageIcon,
  Play,
  Pause,
  Save,
  Sliders,
  Square,
  Upload,
  Video,
  Wand2,
} from "lucide-react";
import {
  applyCanvasFilter,
  FILTER_PRESETS,
  FilterPresetId,
  FilterSettings,
} from "../lib/videoFilters";

type MediaTab = "photo" | "video" | "ai-video";

interface StoryboardScene {
  heading: string;
  subtitle: string;
  skyTop: string;
  skyBottom: string;
  accentColor: string;
  silhouetteStyle: string;
  cameraMotion: string;
  particles: string;
}

interface VideoStoryboard {
  title: string;
  logline: string;
  scenes: StoryboardScene[];
}

interface MediaStudioProps {
  initialTab?: string;
  onSaveCreation: (kind: "photo" | "video", title: string, summary: string, payload: string) => void;
}

export function MediaStudio({ initialTab, onSaveCreation }: MediaStudioProps) {
  const [activeTab, setActiveTab] = useState<MediaTab>(
    initialTab === "video" ? "video" : initialTab === "ai-video" ? "ai-video" : "photo"
  );

  // Shared filter state
  const [filterSettings, setFilterSettings] = useState<FilterSettings>({
    preset: "anime-cel",
    ...FILTER_PRESETS[1].defaults,
  });

  // Photo & AI Art state
  const [photoSrc, setPhotoSrc] = useState<string>(
    "/src/assets/images/anime_filter_sample_1796798770321.jpg"
  );
  const [artPrompt, setArtPrompt] = useState("");
  const [artStyle, setArtStyle] = useState("Anime Cel");
  const [artLoading, setArtLoading] = useState(false);
  const [artNote, setArtNote] = useState<string>("");
  const [photoError, setPhotoError] = useState<string>("");
  const [calibrating, setCalibrating] = useState(false);
  const photoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoImgRef = useRef<HTMLImageElement | null>(null);

  // Video Filter Lab state
  const [videoSrc, setVideoSrc] = useState<string>("");
  const [cameraActive, setCameraActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string>("");
  const [videoLabError, setVideoLabError] = useState<string>("");
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const videoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const sampleImgRef = useRef<HTMLImageElement | null>(null);

  // AI Video Maker state
  const [videoPrompt, setVideoPrompt] = useState(
    "A lone traveler on a rooftop watching golden lantern light drift over Neo-Tokyo"
  );
  const [videoDuration, setVideoDuration] = useState(9);
  const [storyboard, setStoryboard] = useState<VideoStoryboard | null>(null);
  const [videoGenLoading, setVideoGenLoading] = useState(false);
  const [videoGenError, setVideoGenError] = useState("");
  const [isPlayingAiVideo, setIsPlayingAiVideo] = useState(false);
  const [exportingAiVideo, setExportingAiVideo] = useState(false);
  const [exportedAiUrl, setExportedAiUrl] = useState("");
  const aiVideoCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (initialTab === "video" || initialTab === "ai-video" || initialTab === "photo") {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const selectPreset = (id: FilterPresetId) => {
    const found = FILTER_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setFilterSettings({ preset: found.id, ...found.defaults });
  };

  // Draw filtered photo whenever photoSrc or filterSettings changes
  useEffect(() => {
    if (activeTab !== "photo") return;
    const canvas = photoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      photoImgRef.current = img;
      const maxW = 860;
      const scale = Math.min(1, maxW / img.width);
      const w = Math.max(2, Math.round(img.width * scale));
      const h = Math.max(2, Math.round(img.height * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);
      applyCanvasFilter(ctx, w, h, filterSettings);
    };
    img.src = photoSrc;
  }, [photoSrc, filterSettings, activeTab]);

  // Video Filter Lab render loop
  useEffect(() => {
    if (activeTab !== "video") return;
    let rafId = 0;
    const canvas = videoCanvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx) return;

    const fallbackImg = new Image();
    fallbackImg.crossOrigin = "anonymous";
    fallbackImg.src = "/src/assets/images/video_studio_sample_1796798770444.jpg";
    fallbackImg.onload = () => {
      sampleImgRef.current = fallbackImg;
    };

    const renderFrame = (time: number) => {
      const w = 720;
      const h = 405;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;

      const vid = videoElRef.current;
      if (vid && (cameraActive || videoSrc) && vid.readyState >= 2) {
        ctx.drawImage(vid, 0, 0, w, h);
      } else if (sampleImgRef.current) {
        // Gentle motion pan over alpine sample so users can preview live video filters immediately
        const zoom = 1.08 + Math.sin(time * 0.0007) * 0.04;
        const dw = w * zoom;
        const dh = h * zoom;
        const dx = (w - dw) / 2 + Math.sin(time * 0.0005) * 18;
        const dy = (h - dh) / 2;
        ctx.drawImage(sampleImgRef.current, dx, dy, dw, dh);
      } else {
        ctx.fillStyle = "#121722";
        ctx.fillRect(0, 0, w, h);
      }

      applyCanvasFilter(ctx, w, h, filterSettings, time);
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeTab, cameraActive, videoSrc, filterSettings]);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // AI Video Storyboard Canvas animation loop
  useEffect(() => {
    if (activeTab !== "ai-video" || !storyboard) return;
    const canvas = aiVideoCanvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx) return;

    canvas.width = 768;
    canvas.height = 432;
    let rafId = 0;
    let startTime = performance.now();

    const drawScene = (now: number) => {
      const elapsedSec = isPlayingAiVideo ? ((now - startTime) / 1000) % videoDuration : 1.2;
      const sceneCount = Math.max(1, storyboard.scenes.length);
      const secPerScene = videoDuration / sceneCount;
      const sceneIdx = Math.min(sceneCount - 1, Math.floor(elapsedSec / secPerScene));
      const localT = (elapsedSec % secPerScene) / secPerScene;
      const scene = storyboard.scenes[sceneIdx];

      // Sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, scene.skyTop || "#0f172a");
      grad.addColorStop(1, scene.skyBottom || "#334155");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Sun / Moon glow
      const orbX = canvas.width * (0.25 + sceneIdx * 0.25 + localT * 0.08);
      const orbY = canvas.height * 0.34;
      const orbGrad = ctx.createRadialGradient(orbX, orbY, 8, orbX, orbY, 120);
      orbGrad.addColorStop(0, scene.accentColor || "#fbbf24");
      orbGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(orbX, orbY, 120, 0, Math.PI * 2);
      ctx.fill();

      // Parallax silhouette layers
      const panOffset =
        scene.cameraMotion === "pan-left"
          ? -localT * 60
          : scene.cameraMotion === "pan-right"
          ? localT * 60
          : Math.sin(localT * Math.PI) * 20;

      ctx.fillStyle = "rgba(10, 14, 24, 0.86)";
      ctx.beginPath();
      ctx.moveTo(0, canvas.height);
      for (let x = -80; x <= canvas.width + 80; x += 48) {
        const ridge =
          scene.silhouetteStyle === "city"
            ? canvas.height - 90 - ((Math.abs(x * 13 + sceneIdx * 7) % 5) * 28)
            : canvas.height - 100 - Math.sin(x * 0.015 + sceneIdx) * 42 - Math.cos(x * 0.04) * 18;
        ctx.lineTo(x + panOffset, ridge);
      }
      ctx.lineTo(canvas.width, canvas.height);
      ctx.closePath();
      ctx.fill();

      // Particles (sakura, rain, stars, embers, speedlines)
      ctx.save();
      for (let i = 0; i < 36; i++) {
        const px = ((i * 97 + elapsedSec * 55) % (canvas.width + 40)) - 20;
        const py = ((i * 53 + elapsedSec * (scene.particles === "rain" ? 260 : 48)) % (canvas.height + 20)) - 10;
        if (scene.particles === "rain") {
          ctx.strokeStyle = "rgba(186, 230, 253, 0.45)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 6, py + 18);
          ctx.stroke();
        } else if (scene.particles === "speedlines") {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + 48, py);
          ctx.stroke();
        } else {
          ctx.fillStyle =
            scene.particles === "sakura"
              ? "rgba(251, 207, 232, 0.78)"
              : scene.particles === "embers"
              ? "rgba(251, 191, 36, 0.8)"
              : "rgba(248, 250, 252, 0.75)";
          ctx.beginPath();
          ctx.ellipse(px, py, 4, 2.5, elapsedSec + i, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Apply selected visual filter to the AI rendered scene
      applyCanvasFilter(ctx, canvas.width, canvas.height, filterSettings, now);

      // Kinetic editorial typography overlay (drawn crisp after filter)
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, canvas.height - 96, canvas.width, 96);
      ctx.fillStyle = "#ffffff";
      ctx.font = "600 24px 'Bricolage Grotesque', sans-serif";
      ctx.fillText(scene.heading, 28, canvas.height - 54);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "400 14px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(scene.subtitle, 28, canvas.height - 28);

      if (isPlayingAiVideo) {
        rafId = requestAnimationFrame(drawScene);
      }
    };

    rafId = requestAnimationFrame(drawScene);
    return () => cancelAnimationFrame(rafId);
  }, [activeTab, storyboard, isPlayingAiVideo, videoDuration, filterSettings]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPhotoSrc(url);
    setArtNote("");
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const url = URL.createObjectURL(file);
    setVideoSrc(url);
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
      videoElRef.current.src = url;
      videoElRef.current.play().catch(() => {});
    }
  };

  const startCamera = async () => {
    setVideoLabError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      mediaStreamRef.current = stream;
      setCameraActive(true);
      setVideoSrc("");
      if (videoElRef.current) {
        videoElRef.current.srcObject = stream;
        videoElRef.current.play().catch(() => {});
      }
    } catch (err) {
      setVideoLabError(
        err instanceof Error ? err.message : "Camera permission is required for live video filters."
      );
    }
  };

  const stopCamera = () => {
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    setCameraActive(false);
  };

  const toggleRecording = () => {
    const canvas = videoCanvasRef.current;
    if (!canvas) return;
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    setRecordedUrl("");
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      setRecordedUrl(URL.createObjectURL(blob));
    };
    recorder.start();
    recorderRef.current = recorder;
    setIsRecording(true);
  };

  const handleGenerateArtwork = async () => {
    if (!artPrompt.trim()) return;
    setArtLoading(true);
    setPhotoError("");
    try {
      const res = await fetch("/api/ai/create-artwork", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: artPrompt, style: artStyle, aspect: "4:3" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate artwork.");
      if (data.svgMarkup) {
        const blob = new Blob([data.svgMarkup], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        setPhotoSrc(url);
        setArtNote(data.caption || data.title || "AI Artwork ready");
      }
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Artwork generation failed.");
    } finally {
      setArtLoading(false);
    }
  };

  const handleAiCalibrate = async () => {
    const canvas = photoCanvasRef.current;
    const img = photoImgRef.current;
    if (!canvas || !img) return;
    setCalibrating(true);
    setPhotoError("");
    try {
      const temp = document.createElement("canvas");
      temp.width = Math.min(480, img.width);
      temp.height = Math.round((temp.width / img.width) * img.height);
      const tctx = temp.getContext("2d");
      tctx?.drawImage(img, 0, 0, temp.width, temp.height);
      const dataUrl = temp.toDataURL("image/jpeg", 0.78);
      const base64 = dataUrl.split(",")[1];

      const res = await fetch("/api/ai/analyze-filter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: "image/jpeg",
          targetStyle: FILTER_PRESETS.find((p) => p.id === filterSettings.preset)?.label || "Anime Cel",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Calibration failed.");
      setFilterSettings((prev) => ({
        ...prev,
        contrast: data.contrast ?? prev.contrast,
        saturation: data.saturation ?? prev.saturation,
        brightness: data.brightness ?? prev.brightness,
        posterizeLevels: data.posterizeLevels ?? prev.posterizeLevels,
        edgeStrength: data.edgeStrength ?? prev.edgeStrength,
        warmth: data.warmth ?? prev.warmth,
      }));
      setArtNote(data.creativeNote || "AI calibrated anime tone curves.");
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "AI calibration failed.");
    } finally {
      setCalibrating(false);
    }
  };

  const handleGenerateAiVideo = async () => {
    if (!videoPrompt.trim()) return;
    setVideoGenLoading(true);
    setVideoGenError("");
    setExportedAiUrl("");
    try {
      const res = await fetch("/api/ai/create-video-storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: videoPrompt,
          filterPreset: filterSettings.preset,
          duration: videoDuration,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate video.");
      setStoryboard(data);
      setIsPlayingAiVideo(true);
    } catch (err) {
      setVideoGenError(err instanceof Error ? err.message : "Video generation failed.");
    } finally {
      setVideoGenLoading(false);
    }
  };

  const handleExportAiVideo = () => {
    const canvas = aiVideoCanvasRef.current;
    if (!canvas || !storyboard) return;
    setIsPlayingAiVideo(true);
    setExportingAiVideo(true);
    setExportedAiUrl("");
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      setExportedAiUrl(URL.createObjectURL(blob));
      setExportingAiVideo(false);
    };
    recorder.start();
    setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, Math.min(videoDuration, 8) * 1000);
  };

  const downloadFilteredPhoto = () => {
    const canvas = photoCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `ghub-${filterSettings.preset}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const savePhotoCreation = () => {
    const canvas = photoCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
    onSaveCreation(
      "photo",
      artPrompt.trim() ? artPrompt.slice(0, 48) : `Filtered Portrait (${filterSettings.preset})`,
      artNote || `Styled with ${filterSettings.preset} filter`,
      dataUrl
    );
  };

  return (
    <div className="space-y-6">
      {/* Studio Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">AI Media &amp; Anime Filter Studio</h1>
          <p className="text-sm text-slate-400">
            Create AI artwork, stylize photos with Anime Cel shaders, and filter or render videos.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#121722] border border-slate-800 rounded-xl">
          <button
            onClick={() => setActiveTab("photo")}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              activeTab === "photo" ? "bg-amber-400 text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            Photo &amp; Anime Filter
          </button>
          <button
            onClick={() => setActiveTab("video")}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              activeTab === "video" ? "bg-amber-400 text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            Video Filter Lab
          </button>
          <button
            onClick={() => setActiveTab("ai-video")}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              activeTab === "ai-video" ? "bg-amber-400 text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            AI Video Maker
          </button>
        </div>
      </div>

      {/* Filter Preset Strip (Shared across all 3 modes) */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_PRESETS.map((preset) => (
          <button
            key={preset.id}
            onClick={() => selectPreset(preset.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              filterSettings.preset === preset.id
                ? "bg-amber-400/15 border-amber-400 text-amber-300"
                : "bg-[#121722] border-slate-800 text-slate-300 hover:border-slate-700"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Photo & Anime Filter */}
      {activeTab === "photo" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-[#121722] border border-slate-800/90 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Photo
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                <button
                  onClick={handleAiCalibrate}
                  disabled={calibrating}
                  className="px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  {calibrating ? "Analyzing..." : "AI Auto-Calibrate"}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={savePhotoCreation}
                  className="px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
                <button
                  onClick={downloadFilteredPhoto}
                  className="px-4 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PNG
                </button>
              </div>
            </div>

            <div className="bg-black/40 rounded-xl overflow-hidden flex items-center justify-center min-h-[360px]">
              <canvas ref={photoCanvasRef} className="max-w-full max-h-[520px] rounded-lg" />
            </div>

            {artNote && <p className="text-xs text-slate-300">{artNote}</p>}
            {photoError && <p className="text-xs text-rose-400">{photoError}</p>}
          </div>

          <div className="lg:col-span-4 space-y-5">
            {/* AI Illustration Generator */}
            <div className="bg-[#121722] border border-slate-800/90 rounded-2xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-white">Generate AI Photo / Anime Art</h2>
              <textarea
                rows={3}
                value={artPrompt}
                onChange={(e) => setArtPrompt(e.target.value)}
                placeholder="Describe a scene, portrait, or anime world..."
                className="w-full bg-[#0B0E14] border border-slate-800 rounded-xl p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
              <div className="flex items-center gap-2">
                <select
                  value={artStyle}
                  onChange={(e) => setArtStyle(e.target.value)}
                  className="flex-1 bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200"
                >
                  <option value="Anime Cel">Anime Cel</option>
                  <option value="Pastel Sky">Pastel Sky</option>
                  <option value="Cyberpunk Tokyo">Cyberpunk Tokyo</option>
                  <option value="Editorial Minimal">Editorial Minimal</option>
                  <option value="Manga Ink">Manga Ink</option>
                </select>
                <button
                  onClick={handleGenerateArtwork}
                  disabled={artLoading || !artPrompt.trim()}
                  className="px-4 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  {artLoading ? "Creating..." : "Create"}
                </button>
              </div>
            </div>

            {/* Precision Filter Sliders */}
            <div className="bg-[#121722] border border-slate-800/90 rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-semibold text-white">Shader Controls</h2>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Anime Ink Edges</span>
                  <span className="tabular-nums">{Math.round(filterSettings.edgeStrength * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={filterSettings.edgeStrength}
                  onChange={(e) =>
                    setFilterSettings((s) => ({ ...s, edgeStrength: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Cel Color Bands</span>
                  <span className="tabular-nums">
                    {filterSettings.posterizeLevels === 0 ? "Off" : filterSettings.posterizeLevels}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={14}
                  step={1}
                  value={filterSettings.posterizeLevels}
                  onChange={(e) =>
                    setFilterSettings((s) => ({ ...s, posterizeLevels: parseInt(e.target.value, 10) }))
                  }
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Saturation</span>
                  <span className="tabular-nums">{filterSettings.saturation.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={filterSettings.saturation}
                  onChange={(e) =>
                    setFilterSettings((s) => ({ ...s, saturation: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Contrast</span>
                  <span className="tabular-nums">{filterSettings.contrast.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.7}
                  step={0.05}
                  value={filterSettings.contrast}
                  onChange={(e) =>
                    setFilterSettings((s) => ({ ...s, contrast: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-amber-400"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Video Filter Lab */}
      {activeTab === "video" && (
        <div className="bg-[#121722] border border-slate-800/90 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                Upload Video
                <input type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" />
              </label>
              {!cameraActive ? (
                <button
                  onClick={startCamera}
                  className="px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Use Live Camera
                </button>
              ) : (
                <button
                  onClick={stopCamera}
                  className="px-3.5 py-2 text-xs font-medium bg-rose-500/20 border border-rose-500/40 text-rose-300 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop Camera
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={toggleRecording}
                className={`px-4 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap ${
                  isRecording
                    ? "bg-rose-500 text-white hover:bg-rose-400"
                    : "bg-amber-400 text-slate-950 hover:bg-amber-300"
                }`}
              >
                {isRecording ? <Square className="w-3.5 h-3.5" /> : <Film className="w-3.5 h-3.5" />}
                {isRecording ? "Stop Recording" : "Record Filtered Clip"}
              </button>

              {recordedUrl && (
                <a
                  href={recordedUrl}
                  download={`ghub-filtered-${filterSettings.preset}.webm`}
                  className="px-3.5 py-2 text-xs font-medium bg-emerald-500 text-slate-950 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download WebM
                </a>
              )}
            </div>
          </div>

          <video ref={videoElRef} muted loop playsInline className="hidden" />

          <div className="bg-black/50 rounded-xl overflow-hidden flex items-center justify-center">
            <canvas ref={videoCanvasRef} className="w-full max-w-3xl aspect-video rounded-lg" />
          </div>

          {videoLabError && <p className="text-xs text-rose-400">{videoLabError}</p>}
          {recordedUrl && (
            <div className="pt-2 space-y-2">
              <p className="text-xs text-slate-400">Recorded Filtered Preview</p>
              <video src={recordedUrl} controls className="w-full max-w-md rounded-xl border border-slate-800" />
            </div>
          )}
        </div>
      )}

      {/* TAB 3: AI Video Maker */}
      {activeTab === "ai-video" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-[#121722] border border-slate-800/90 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Direct AI Motion Video</h2>
            <p className="text-xs text-slate-400">
              AI directs a multi-scene animated composition with your chosen Anime or Cinema shader, ready to export as WebM.
            </p>
            <textarea
              rows={4}
              value={videoPrompt}
              onChange={(e) => setVideoPrompt(e.target.value)}
              placeholder="Describe the story, mood, and camera movement..."
              className="w-full bg-[#0B0E14] border border-slate-800 rounded-xl p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs text-slate-400">
                Duration
                <select
                  value={videoDuration}
                  onChange={(e) => setVideoDuration(parseInt(e.target.value, 10))}
                  className="ml-2 bg-[#0B0E14] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value={6}>6s</option>
                  <option value={9}>9s</option>
                  <option value={12}>12s</option>
                </select>
              </label>

              <button
                onClick={handleGenerateAiVideo}
                disabled={videoGenLoading || !videoPrompt.trim()}
                className="px-4 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {videoGenLoading ? "Directing Scenes..." : "Generate AI Video"}
              </button>
            </div>
            {videoGenError && <p className="text-xs text-rose-400">{videoGenError}</p>}
          </div>

          <div className="lg:col-span-7 bg-[#121722] border border-slate-800/90 rounded-2xl p-6 space-y-4">
            {storyboard ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-white">{storyboard.title}</h3>
                    <p className="text-xs text-slate-400">{storyboard.logline}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsPlayingAiVideo((v) => !v)}
                      className="px-3 py-1.5 text-xs font-medium bg-slate-800 text-slate-100 rounded-lg inline-flex items-center gap-1.5"
                    >
                      {isPlayingAiVideo ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {isPlayingAiVideo ? "Pause" : "Play"}
                    </button>
                    <button
                      onClick={handleExportAiVideo}
                      disabled={exportingAiVideo}
                      className="px-3.5 py-1.5 text-xs font-semibold bg-amber-400 text-slate-950 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {exportingAiVideo ? "Rendering WebM..." : "Export WebM"}
                    </button>
                    <button
                      onClick={() =>
                        onSaveCreation(
                          "video",
                          storyboard.title,
                          storyboard.logline,
                          JSON.stringify(storyboard)
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium bg-slate-800 text-slate-100 rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save
                    </button>
                  </div>
                </div>

                <canvas
                  ref={aiVideoCanvasRef}
                  className="w-full aspect-video rounded-xl border border-slate-800 bg-black"
                />

                {exportedAiUrl && (
                  <div className="flex items-center justify-between bg-[#0B0E14] border border-slate-800 rounded-xl p-3">
                    <span className="text-xs text-emerald-400">Video rendered and ready.</span>
                    <a
                      href={exportedAiUrl}
                      download={`${storyboard.title.toLowerCase().replace(/\s+/g, "-")}.webm`}
                      className="px-3 py-1.5 text-xs font-semibold bg-emerald-400 text-slate-950 rounded-lg"
                    >
                      Download Video File
                    </a>
                  </div>
                )}
              </>
            ) : (
              <div className="aspect-video rounded-xl border border-dashed border-slate-800 flex flex-col items-center justify-center text-center p-8 space-y-2">
                <Film className="w-8 h-8 text-slate-600" />
                <p className="text-sm text-slate-300">Your AI-directed video preview will play here</p>
                <p className="text-xs text-slate-500">
                  Choose any Anime or Cinema filter above and click Generate AI Video.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

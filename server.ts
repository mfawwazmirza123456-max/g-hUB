import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

const app = express();
app.use(express.json({ limit: "15mb" }));

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "g-hub" });
});

app.post("/api/ai/build-app", async (req, res) => {
  try {
    const prompt = String(req.body?.prompt ?? "").trim();
    if (!prompt) {
      res.status(400).json({ error: "Please describe the app you want to build." });
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Build a complete, self-contained, polished, interactive single-file HTML5 web application for this request: "${prompt}".
Requirements:
- Return clean, modern dark-mode or adaptive UI with crisp typography, responsive layout, zero external broken images, and full working interactivity in vanilla JavaScript inside a single HTML document.
- Do not use window.alert or window.confirm.
- Make every button, input, and state transition work reliably.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "Short clean app title" },
            description: { type: Type.STRING, description: "One-sentence summary of what the app does" },
            category: { type: Type.STRING, description: "App category such as Productivity, Finance, Media, or Utility" },
            htmlCode: { type: Type.STRING, description: "Complete valid HTML5 document starting with <!DOCTYPE html> containing inline <style> and <script>" },
          },
          required: ["title", "description", "category", "htmlCode"],
        },
      },
    });

    const raw = (response.text ?? "{}").trim();
    const parsed = JSON.parse(raw);
    res.json(parsed);
  } catch (err) {
    console.error("Error in /api/ai/build-app:", err);
    const message = err instanceof Error ? err.message : "Failed to generate app.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/ai/create-artwork", async (req, res) => {
  try {
    const prompt = String(req.body?.prompt ?? "").trim();
    const style = String(req.body?.style ?? "Anime Cel").trim();
    const aspect = String(req.body?.aspect ?? "4:3").trim();
    if (!prompt) {
      res.status(400).json({ error: "Please enter a photo or illustration prompt." });
      return;
    }

    const width = aspect === "16:9" ? 1280 : aspect === "1:1" ? 1024 : aspect === "9:16" ? 720 : 1024;
    const height = aspect === "16:9" ? 720 : aspect === "1:1" ? 1024 : aspect === "9:16" ? 1280 : 768;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Create a richly layered, atmospheric vector illustration in SVG format for: "${prompt}".
Visual style: ${style}.
Canvas size: viewBox="0 0 ${width} ${height}".
Instructions:
- Use rich <defs> with <linearGradient>, <radialGradient>, soft <filter> glow/blur, layered foreground/midground/background silhouettes, lighting shafts, expressive character or architectural shapes, and crisp anime/editorial linework.
- Ensure the <svg> tag includes xmlns="http://www.w3.org/2000/svg" and viewBox="0 0 ${width} ${height}" and fills the entire canvas cleanly with zero white gaps.
- Do not include <script> tags or external href URLs inside the SVG.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            caption: { type: Type.STRING },
            palette: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            svgMarkup: { type: Type.STRING },
          },
          required: ["title", "caption", "palette", "svgMarkup"],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? "{}").trim());
    res.json({ ...parsed, width, height });
  } catch (err) {
    console.error("Error in /api/ai/create-artwork:", err);
    const message = err instanceof Error ? err.message : "Failed to generate AI artwork.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/ai/analyze-filter", async (req, res) => {
  try {
    const imageBase64 = String(req.body?.imageBase64 ?? "");
    const mimeType = String(req.body?.mimeType ?? "image/jpeg");
    const targetStyle = String(req.body?.targetStyle ?? "Anime Cel");

    if (!imageBase64) {
      res.status(400).json({ error: "No image data supplied." });
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: {
        parts: [
          {
            inlineData: {
              data: imageBase64,
              mimeType,
            },
          },
          {
            text: `Analyze this photo and return optimal real-time GPU/Canvas filter calibration values to transform it into a "${targetStyle}" look. Also write a brief creative direction note describing the lighting and anime color palette.`,
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            contrast: { type: Type.NUMBER, description: "0.8 to 1.6" },
            saturation: { type: Type.NUMBER, description: "0.0 to 2.0" },
            brightness: { type: Type.NUMBER, description: "0.85 to 1.25" },
            posterizeLevels: { type: Type.INTEGER, description: "4 to 16" },
            edgeStrength: { type: Type.NUMBER, description: "0.0 to 1.0" },
            warmth: { type: Type.NUMBER, description: "-30 to 30" },
            creativeNote: { type: Type.STRING },
          },
          required: ["contrast", "saturation", "brightness", "posterizeLevels", "edgeStrength", "warmth", "creativeNote"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{}").trim()));
  } catch (err) {
    console.error("Error in /api/ai/analyze-filter:", err);
    const message = err instanceof Error ? err.message : "Failed to analyze photo filter.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/ai/create-video-storyboard", async (req, res) => {
  try {
    const prompt = String(req.body?.prompt ?? "").trim();
    const filterPreset = String(req.body?.filterPreset ?? "anime-cel");
    const duration = Number(req.body?.duration ?? 8);
    if (!prompt) {
      res.status(400).json({ error: "Please enter a video concept prompt." });
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Direct a 3-scene animated motion-graphics video storyboard for: "${prompt}".
Total duration: ${Math.max(4, Math.min(15, duration))} seconds. Visual filter aesthetic: ${filterPreset}.
For each scene, provide expressive backdrop colors, atmospheric elements, kinetic title/subtitle overlay, camera motion ("zoom-in", "pan-left", "pan-right", "orbit"), and particle effect ("sakura", "rain", "embers", "stars", "speedlines").`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            logline: { type: Type.STRING },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  heading: { type: Type.STRING },
                  subtitle: { type: Type.STRING },
                  skyTop: { type: Type.STRING, description: "Hex color" },
                  skyBottom: { type: Type.STRING, description: "Hex color" },
                  accentColor: { type: Type.STRING, description: "Hex color" },
                  silhouetteStyle: { type: Type.STRING, description: "city, mountains, ocean, studio, or forest" },
                  cameraMotion: { type: Type.STRING, description: "zoom-in, pan-left, pan-right, or orbit" },
                  particles: { type: Type.STRING, description: "sakura, rain, embers, stars, or speedlines" },
                },
                required: ["heading", "subtitle", "skyTop", "skyBottom", "accentColor", "silhouetteStyle", "cameraMotion", "particles"],
              },
            },
          },
          required: ["title", "logline", "scenes"],
        },
      },
    });

    res.json(JSON.parse((response.text ?? "{}").trim()));
  } catch (err) {
    console.error("Error in /api/ai/create-video-storyboard:", err);
    const message = err instanceof Error ? err.message : "Failed to generate video storyboard.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/ai/demo-reply", async (req, res) => {
  try {
    const contactName = String(req.body?.contactName ?? "Maya");
    const message = String(req.body?.message ?? "").trim();
    if (!message) {
      res.status(400).json({ error: "Message is required." });
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `You are ${contactName}, a friendly colleague texting inside G Hub Private Messenger. Reply naturally and concisely (1-2 sentences) to: "${message}".`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    res.json({ reply: (response.text ?? "Got your message!").trim() });
  } catch (err) {
    console.error("Error in /api/ai/demo-reply:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to reply." });
  }
});

// Zero-login private phone directory, threads, and WebRTC signaling
interface ServerThread {
  id: string;
  participants: string[];
  targetPhone: string;
  targetLabel: string;
  lastMessage: string;
  updatedAt: number;
}

interface ServerMessage {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: number;
}

interface ServerCall {
  id: string;
  callerId: string;
  participants: string[];
  calleePhone: string;
  mode: "video" | "audio";
  filterId: string;
  status: "ringing" | "active" | "ended";
  offerSdp?: string;
  answerSdp?: string;
  updatedAt: number;
}

interface ServerIceCandidate {
  id: string;
  senderId: string;
  candidate: string;
  sdpMid?: string;
  sdpMLineIndex?: number;
}

const phoneRegistry = new Map<string, { clientId: string; displayName: string }>();
const threadStore = new Map<string, ServerThread>();
const threadMessages = new Map<string, ServerMessage[]>();
const callStore = new Map<string, ServerCall>();
const callCandidates = new Map<string, ServerIceCandidate[]>();

function normalizeDigits(phone: string) {
  return phone.replace(/[^0-9]/g, "");
}

app.post("/api/messenger/claim-phone", (req, res) => {
  const clientId = String(req.body?.clientId ?? "").trim();
  const phone = String(req.body?.phone ?? "").trim();
  const displayName = String(req.body?.displayName ?? "G Hub Member").trim().slice(0, 64);
  const digits = normalizeDigits(phone);
  if (!clientId || digits.length < 7) {
    res.status(400).json({ error: "Valid clientId and phone number (7+ digits) required." });
    return;
  }
  phoneRegistry.set(digits, { clientId, displayName: displayName || "G Hub Member" });
  res.json({ ok: true, phone, digits });
});

app.get("/api/messenger/threads", (req, res) => {
  const clientId = String(req.query.clientId ?? "").trim();
  if (!clientId) {
    res.json({ threads: [] });
    return;
  }
  const threads = Array.from(threadStore.values())
    .filter((t) => t.participants.includes(clientId))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  res.json({ threads });
});

app.post("/api/messenger/threads", (req, res) => {
  const clientId = String(req.body?.clientId ?? "").trim();
  const targetPhone = String(req.body?.targetPhone ?? "").trim();
  const digits = normalizeDigits(targetPhone);
  if (!clientId || digits.length < 7) {
    res.status(400).json({ error: "Enter a valid phone number (at least 7 digits)." });
    return;
  }

  const existing = Array.from(threadStore.values()).find(
    (t) => t.participants.includes(clientId) && normalizeDigits(t.targetPhone) === digits
  );
  if (existing) {
    res.json({ thread: existing });
    return;
  }

  const reg = phoneRegistry.get(digits);
  const participants = reg && reg.clientId !== clientId ? [clientId, reg.clientId] : [clientId];
  const targetLabel = reg
    ? `${reg.displayName} (${targetPhone})`
    : digits === "15550102026"
    ? "Maya Studio Line (+1 555 010-2026)"
    : targetPhone;

  const id = `thr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const thread: ServerThread = {
    id,
    participants,
    targetPhone,
    targetLabel,
    lastMessage: "Private channel opened",
    updatedAt: Date.now(),
  };
  threadStore.set(id, thread);
  threadMessages.set(id, []);
  res.json({ thread });
});

app.get("/api/messenger/threads/:id/messages", (req, res) => {
  const clientId = String(req.query.clientId ?? "").trim();
  const thread = threadStore.get(req.params.id);
  if (!thread || !thread.participants.includes(clientId)) {
    res.status(404).json({ error: "Thread not found." });
    return;
  }
  res.json({ messages: threadMessages.get(thread.id) ?? [] });
});

app.post("/api/messenger/threads/:id/messages", (req, res) => {
  const clientId = String(req.body?.clientId ?? "").trim();
  const senderName = String(req.body?.senderName ?? "You").trim().slice(0, 64);
  const body = String(req.body?.body ?? "").trim().slice(0, 2000);
  const thread = threadStore.get(req.params.id);
  if (!thread || !thread.participants.includes(clientId)) {
    res.status(404).json({ error: "Thread not found." });
    return;
  }
  if (!body) {
    res.status(400).json({ error: "Message cannot be empty." });
    return;
  }
  const msg: ServerMessage = {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    senderId: clientId,
    senderName,
    body,
    createdAt: Date.now(),
  };
  const list = threadMessages.get(thread.id) ?? [];
  list.push(msg);
  threadMessages.set(thread.id, list.slice(-100));
  thread.lastMessage = body.slice(0, 120);
  thread.updatedAt = Date.now();
  res.json({ message: msg });
});

app.get("/api/calls", (req, res) => {
  const clientId = String(req.query.clientId ?? "").trim();
  if (!clientId) {
    res.json({ calls: [] });
    return;
  }
  const calls = Array.from(callStore.values()).filter((c) => c.participants.includes(clientId));
  res.json({ calls });
});

app.post("/api/calls", (req, res) => {
  const callerId = String(req.body?.callerId ?? "").trim();
  const calleePhone = String(req.body?.calleePhone ?? "").trim();
  const mode = req.body?.mode === "audio" ? "audio" : "video";
  const filterId = String(req.body?.filterId ?? "anime-cel");
  const offerSdp = typeof req.body?.offerSdp === "string" ? req.body.offerSdp : undefined;
  const digits = normalizeDigits(calleePhone);
  if (!callerId || digits.length < 7) {
    res.status(400).json({ error: "Valid callerId and phone number required." });
    return;
  }
  const reg = phoneRegistry.get(digits);
  const participants = reg && reg.clientId !== callerId ? [callerId, reg.clientId] : [callerId];
  const id = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const call: ServerCall = {
    id,
    callerId,
    participants,
    calleePhone,
    mode,
    filterId,
    status: participants.length === 1 ? "active" : "ringing",
    offerSdp,
    updatedAt: Date.now(),
  };
  callStore.set(id, call);
  callCandidates.set(id, []);
  res.json({ call });
});

app.patch("/api/calls/:id", (req, res) => {
  const clientId = String(req.body?.clientId ?? "").trim();
  const call = callStore.get(req.params.id);
  if (!call || !call.participants.includes(clientId)) {
    res.status(404).json({ error: "Call not found." });
    return;
  }
  if (call.status === "ended") {
    res.json({ call });
    return;
  }
  if (req.body?.status === "active" || req.body?.status === "ended") {
    call.status = req.body.status;
  }
  if (typeof req.body?.answerSdp === "string") {
    call.answerSdp = req.body.answerSdp;
  }
  if (typeof req.body?.filterId === "string") {
    call.filterId = req.body.filterId;
  }
  call.updatedAt = Date.now();
  res.json({ call });
});

app.post("/api/calls/:id/candidates", (req, res) => {
  const clientId = String(req.body?.clientId ?? "").trim();
  const call = callStore.get(req.params.id);
  if (!call || !call.participants.includes(clientId)) {
    res.status(404).json({ error: "Call not found." });
    return;
  }
  const list = callCandidates.get(call.id) ?? [];
  list.push({
    id: `ice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    senderId: clientId,
    candidate: String(req.body?.candidate ?? ""),
    sdpMid: typeof req.body?.sdpMid === "string" ? req.body.sdpMid : undefined,
    sdpMLineIndex: typeof req.body?.sdpMLineIndex === "number" ? req.body.sdpMLineIndex : undefined,
  });
  callCandidates.set(call.id, list);
  res.json({ ok: true });
});

app.get("/api/calls/:id/candidates", (req, res) => {
  const clientId = String(req.query.clientId ?? "").trim();
  const call = callStore.get(req.params.id);
  if (!call || !call.participants.includes(clientId)) {
    res.status(404).json({ error: "Call not found." });
    return;
  }
  const list = (callCandidates.get(call.id) ?? []).filter((c) => c.senderId !== clientId);
  res.json({ candidates: list });
});

async function startServer() {
  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`G Hub server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

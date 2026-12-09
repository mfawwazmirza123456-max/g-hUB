import { useState } from "react";
import { Code2, Download, Eye, Monitor, Save, Smartphone, Wand2 } from "lucide-react";

interface BuiltApp {
  title: string;
  description: string;
  category: string;
  htmlCode: string;
}

interface AppBuilderProps {
  initialApp?: BuiltApp | null;
  onSaveCreation: (kind: "app", title: string, summary: string, payload: string) => void;
}

const STARTER_PROMPTS = [
  "Interactive Pomodoro & ambient focus planner with task checklist",
  "Personal expense & savings goal tracker with visual progress bars",
  "Synthesizer 8-pad beat maker using Web Audio API",
  "Language flashcard study deck with flip animation and score tracking",
];

export function AppBuilder({ initialApp, onSaveCreation }: AppBuilderProps) {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [builtApp, setBuiltApp] = useState<BuiltApp | null>(initialApp ?? null);
  const [viewMode, setViewMode] = useState<"preview" | "code">("preview");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");

  const handleBuild = async (overridePrompt?: string) => {
    const activePrompt = (overridePrompt ?? prompt).trim();
    if (!activePrompt) return;
    if (overridePrompt) setPrompt(overridePrompt);
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/ai/build-app", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: activePrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate app.");
      setBuiltApp(data);
      setViewMode("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to build app.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadHtml = () => {
    if (!builtApp) return;
    const blob = new Blob([builtApp.htmlCode], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${builtApp.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/80 pb-4">
        <h1 className="text-2xl font-semibold text-white">AI App Builder</h1>
        <p className="text-sm text-slate-400">
          Describe any app or tool in plain language and run it immediately in a live sandbox.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-[#121722] border border-slate-800/90 rounded-2xl p-5 space-y-4">
          <label className="block space-y-2">
            <span className="text-sm font-medium text-white">What do you want to build?</span>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. A recipe macro calculator with adjustable servings and grocery checklist..."
              className="w-full bg-[#0B0E14] border border-slate-800 rounded-xl p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </label>

          <button
            onClick={() => handleBuild()}
            disabled={loading || !prompt.trim()}
            className="w-full py-2.5 px-4 text-sm font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Wand2 className="w-4 h-4" />
            {loading ? "Generating Live App..." : "Build App with AI"}
          </button>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <div className="pt-3 border-t border-slate-800/80 space-y-2">
            <p className="text-xs text-slate-400">Quick Starter Prompts</p>
            <div className="space-y-1.5">
              {STARTER_PROMPTS.map((starter) => (
                <button
                  key={starter}
                  onClick={() => handleBuild(starter)}
                  disabled={loading}
                  className="w-full text-left px-3 py-2 text-xs text-slate-300 bg-[#0B0E14] hover:bg-slate-800/70 border border-slate-800 rounded-lg transition-colors"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 bg-[#121722] border border-slate-800/90 rounded-2xl p-5 space-y-4">
          {builtApp ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">{builtApp.category}</p>
                  <h2 className="text-base font-semibold text-white truncate">{builtApp.title}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-[#0B0E14] border border-slate-800 rounded-lg">
                    <button
                      onClick={() => setViewMode("preview")}
                      className={`px-2.5 py-1 text-xs rounded-md inline-flex items-center gap-1 ${
                        viewMode === "preview" ? "bg-slate-800 text-white" : "text-slate-400"
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </button>
                    <button
                      onClick={() => setViewMode("code")}
                      className={`px-2.5 py-1 text-xs rounded-md inline-flex items-center gap-1 ${
                        viewMode === "code" ? "bg-slate-800 text-white" : "text-slate-400"
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      HTML
                    </button>
                  </div>

                  {viewMode === "preview" && (
                    <div className="flex items-center gap-1 p-1 bg-[#0B0E14] border border-slate-800 rounded-lg">
                      <button
                        onClick={() => setDevice("desktop")}
                        aria-label="Desktop preview"
                        className={`p-1.5 rounded-md ${
                          device === "desktop" ? "bg-slate-800 text-white" : "text-slate-400"
                        }`}
                      >
                        <Monitor className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDevice("mobile")}
                        aria-label="Mobile preview"
                        className={`p-1.5 rounded-md ${
                          device === "mobile" ? "bg-slate-800 text-white" : "text-slate-400"
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() =>
                      onSaveCreation("app", builtApp.title, builtApp.description, builtApp.htmlCode)
                    }
                    className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save
                  </button>

                  <button
                    onClick={handleDownloadHtml}
                    className="px-3 py-1.5 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export
                  </button>
                </div>
              </div>

              {viewMode === "preview" ? (
                <div className="flex justify-center bg-[#0B0E14] rounded-xl p-3 border border-slate-800">
                  <iframe
                    title={builtApp.title}
                    srcDoc={builtApp.htmlCode}
                    sandbox="allow-scripts"
                    className={`bg-white rounded-lg border border-slate-800 transition-all ${
                      device === "mobile" ? "w-[375px] h-[560px]" : "w-full h-[560px]"
                    }`}
                  />
                </div>
              ) : (
                <pre className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-300 overflow-auto max-h-[560px]">
                  {builtApp.htmlCode}
                </pre>
              )}
            </>
          ) : (
            <div className="h-[520px] border border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center text-center p-8 space-y-2">
              <Code2 className="w-8 h-8 text-slate-600" />
              <p className="text-sm text-slate-300">No app generated yet</p>
              <p className="text-xs text-slate-500 max-w-sm">
                Enter an idea on the left or pick a starter prompt to generate and run an interactive web app.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

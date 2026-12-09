import { ArrowRight, Code2, Film, Gamepad2, LayoutGrid, PhoneCall, Trash2, Wand2 } from "lucide-react";

export type HubSection = "overview" | "studio" | "builder" | "messenger" | "games" | "apps";

export interface SavedCreation {
  id: string;
  kind: "photo" | "video" | "app";
  title: string;
  summary: string;
  payload: string;
  createdAtLabel: string;
}

interface OverviewHubProps {
  onNavigate: (section: HubSection, subTab?: string) => void;
  creations: SavedCreation[];
  onDeleteCreation: (id: string) => void;
  onOpenCreation: (item: SavedCreation) => void;
}

export function OverviewHub({
  onNavigate,
  creations,
  onDeleteCreation,
  onOpenCreation,
}: OverviewHubProps) {
  return (
    <div className="space-y-12">
      {/* Hero Asymmetric Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-[#121722] border border-slate-800/90 rounded-2xl p-8 lg:p-10">
          <div className="space-y-5">
            <p className="text-xs font-medium tracking-wide text-amber-400">
              AI Studio · Private Calling · 100 Games · 20 Utility Apps
            </p>
            <h1 className="text-4xl lg:text-5xl font-semibold tracking-tight text-white leading-[1.08] text-balance max-w-2xl">
              Create media, build apps, message privately, and play in one workspace.
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-xl">
              Transform photos and live video with real-time Anime Cel and cinema filters, generate runnable web apps with AI, call or text any phone number privately, and jump straight into 100 playable games.
            </p>
          </div>

          <div className="pt-8 flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigate("studio")}
              className="px-5 py-2.5 text-sm font-semibold bg-amber-400 text-slate-950 rounded-lg hover:bg-amber-300 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-4 h-4" />
              Open AI Media Studio
            </button>
            <button
              onClick={() => onNavigate("messenger")}
              className="px-5 py-2.5 text-sm font-medium bg-slate-800/80 text-slate-100 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <PhoneCall className="w-4 h-4" />
              Private Messenger &amp; Calls
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-slate-800/90 min-h-[300px] bg-gradient-to-br from-slate-900 to-slate-950">
          <img
            src="/src/assets/images/ghub_hero_studio_1796798768521.jpg"
            alt="G Hub creative workstation"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex flex-col justify-end p-6">
            <p className="text-xs text-slate-300">Unified Studio</p>
            <p className="text-lg font-semibold text-white">Real-time Anime Filters, AI Apps &amp; WebRTC Calling</p>
          </div>
        </div>
      </section>

      {/* Primary Workspaces Grid */}
      <section className="space-y-5">
        <div className="flex items-baseline justify-between border-b border-slate-800/80 pb-3">
          <h2 className="text-2xl font-semibold text-white">Workspaces</h2>
          <p className="text-xs text-slate-400">Select any studio to launch immediately</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <button
            onClick={() => onNavigate("studio", "photo")}
            className="group text-left bg-[#121722] border border-slate-800/90 rounded-2xl overflow-hidden hover:border-amber-400/50 transition-colors flex flex-col"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-900 relative">
              <img
                src="/src/assets/images/anime_filter_sample_1796798770321.jpg"
                alt="Anime Filter and AI Photo Studio"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-3">
              <div>
                <p className="text-xs text-slate-400">Photo &amp; Art · Anime Cel · AI Vector</p>
                <h3 className="text-lg font-semibold text-white mt-1">AI Photo &amp; Anime Filter</h3>
                <p className="text-sm text-slate-400 mt-1">
                  Apply Anime Cel-Shade, Manga Ink, and Pastel Sky filters to photos or generate new AI illustrations.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                Open Photo Studio <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>

          <button
            onClick={() => onNavigate("studio", "video")}
            className="group text-left bg-[#121722] border border-slate-800/90 rounded-2xl overflow-hidden hover:border-amber-400/50 transition-colors flex flex-col"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-900 relative">
              <img
                src="/src/assets/images/video_studio_sample_1796798770444.jpg"
                alt="AI Video Maker and Live Video Filter Lab"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-3">
              <div>
                <p className="text-xs text-slate-400">Video Filters · AI Motion Export</p>
                <h3 className="text-lg font-semibold text-white mt-1">AI Video &amp; Filter Lab</h3>
                <p className="text-sm text-slate-400 mt-1">
                  Filter uploaded clips or webcam feeds in real time, or direct AI motion videos and export WebM.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                Open Video Lab <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>

          <button
            onClick={() => onNavigate("games")}
            className="group text-left bg-[#121722] border border-slate-800/90 rounded-2xl overflow-hidden hover:border-amber-400/50 transition-colors flex flex-col"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-900 relative">
              <img
                src="/src/assets/images/arcade_featured_cover_1796798771109.jpg"
                alt="Top 100 Best Games Arcade"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-3">
              <div>
                <p className="text-xs text-slate-400">100 Playable Titles · Local High Scores</p>
                <h3 className="text-lg font-semibold text-white mt-1">Top 100 Best Games</h3>
                <p className="text-sm text-slate-400 mt-1">
                  Chess, Tetris, 2048, Snake, Minesweeper, Space Invaders, Word Guess, and 93 more instant games.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                Browse 100 Games <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>
        </div>

        {/* Secondary Workspace Row (Typographic Clean Cards) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <button
            onClick={() => onNavigate("builder")}
            className="text-left bg-[#121722] border border-slate-800/90 rounded-2xl p-6 hover:border-amber-400/50 transition-colors space-y-3"
          >
            <Code2 className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-base font-semibold text-white">AI App Builder</h3>
              <p className="text-sm text-slate-400 mt-1">
                Describe any calculator, planner, or interactive tool and run the live generated app instantly.
              </p>
            </div>
          </button>

          <button
            onClick={() => onNavigate("messenger")}
            className="text-left bg-[#121722] border border-slate-800/90 rounded-2xl p-6 hover:border-amber-400/50 transition-colors space-y-3"
          >
            <PhoneCall className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-semibold text-white">Private Phone Chat &amp; Calls</h3>
              <p className="text-sm text-slate-400 mt-1">
                Message any phone number privately and launch WebRTC video calls with live Anime video filters.
              </p>
            </div>
          </button>

          <button
            onClick={() => onNavigate("apps")}
            className="text-left bg-[#121722] border border-slate-800/90 rounded-2xl p-6 hover:border-amber-400/50 transition-colors space-y-3"
          >
            <LayoutGrid className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="text-base font-semibold text-white">20 Helpful Apps by Category</h3>
              <p className="text-sm text-slate-400 mt-1">
                Productivity, Finance, Design, Health, and Developer utilities ready to use without leaving G Hub.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Saved Studio Creations */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between border-b border-slate-800/80 pb-3">
          <h2 className="text-xl font-semibold text-white">Saved Studio Library</h2>
          <span className="text-xs text-slate-400 tabular-nums">{creations.length} items</span>
        </div>

        {creations.length === 0 ? (
          <div className="bg-[#121722] border border-slate-800/90 rounded-2xl p-8 text-center space-y-3">
            <Film className="w-6 h-6 text-slate-500 mx-auto" />
            <p className="text-sm text-slate-300">No saved creations yet.</p>
            <p className="text-xs text-slate-400">
              Generate an AI photo, filter a video, or build an app to save it to your studio library.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {creations.map((item) => (
              <div
                key={item.id}
                className="bg-[#121722] border border-slate-800/90 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs text-slate-400">
                    {item.kind === "photo" ? "Photo" : item.kind === "video" ? "Video" : "App"} · {item.createdAtLabel}
                  </p>
                  <h3 className="text-sm font-semibold text-white truncate">{item.title}</h3>
                  <p className="text-xs text-slate-400 line-clamp-2">{item.summary}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
                  <button
                    onClick={() => onOpenCreation(item)}
                    className="text-xs font-medium text-amber-400 hover:text-amber-300"
                  >
                    Open in Studio
                  </button>
                  <button
                    onClick={() => onDeleteCreation(item.id)}
                    aria-label="Delete saved creation"
                    className="p-1.5 text-slate-400 hover:text-rose-400 rounded-md"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

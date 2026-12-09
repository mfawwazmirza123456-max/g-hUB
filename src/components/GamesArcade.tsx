import { useMemo, useState } from "react";
import { ArrowLeft, Gamepad2, Search, Trophy } from "lucide-react";
import { ArcadeGame, GAME_GENRES, GameGenre, TOP_100_GAMES } from "../data/top100Games";
import { PlayableGameCanvas } from "./games/GameEngines";

export function GamesArcade() {
  const [genre, setGenre] = useState<GameGenre>("All");
  const [search, setSearch] = useState("");
  const [activeGame, setActiveGame] = useState<ArcadeGame | null>(null);
  const [highScores, setHighScores] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem("ghub_high_scores") || "{}");
    } catch {
      return {};
    }
  });

  const filtered = useMemo(() => {
    return TOP_100_GAMES.filter((g) => {
      const okGenre = genre === "All" || g.genre === genre;
      const q = search.trim().toLowerCase();
      const okQ = !q || g.title.toLowerCase().includes(q) || String(g.rank) === q;
      return okGenre && okQ;
    });
  }, [genre, search]);

  const handleScoreUpdate = (gameId: string, score: number) => {
    setHighScores((prev) => {
      if ((prev[gameId] ?? 0) >= score) return prev;
      const next = { ...prev, [gameId]: score };
      localStorage.setItem("ghub_high_scores", JSON.stringify(next));
      return next;
    });
  };

  if (activeGame) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveGame(null)}
              className="px-3 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All 100 Games
            </button>
            <div>
              <p className="text-xs text-slate-400">
                #{activeGame.rank} · {activeGame.genre} · {activeGame.variantLabel}
              </p>
              <h1 className="text-xl font-semibold text-white">{activeGame.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-amber-400 font-mono tabular-nums">
            <Trophy className="w-4 h-4" />
            Best: {highScores[activeGame.id] ?? 0}
          </div>
        </div>

        <div className="bg-[#121722] border border-slate-800/90 rounded-2xl p-6">
          <PlayableGameCanvas
            game={activeGame}
            onScoreUpdate={(s) => handleScoreUpdate(activeGame.id, s)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Top 100 Best Games</h1>
          <p className="text-sm text-slate-400">
            All 100 ranked arcade, puzzle, strategy, and word games are playable right inside G Hub.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search #1–100 or title..."
            className="w-full bg-[#121722] border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {/* Genre Filters */}
      <div className="flex flex-wrap items-center gap-1.5">
        {GAME_GENRES.map((g) => (
          <button
            key={g}
            onClick={() => setGenre(g)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              genre === g
                ? "bg-amber-400 text-slate-950 border-amber-400"
                : "bg-[#121722] border-slate-800 text-slate-300 hover:border-slate-700"
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Top 100 Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.map((game) => (
          <button
            key={game.id}
            onClick={() => setActiveGame(game)}
            className="text-left bg-[#121722] border border-slate-800/90 hover:border-amber-400/60 rounded-xl p-4 transition-colors flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                <span>#{game.rank} · {game.genre}</span>
                {highScores[game.id] ? (
                  <span className="text-amber-400 font-mono">Best {highScores[game.id]}</span>
                ) : null}
              </div>
              <h3 className="text-sm font-semibold text-white truncate">{game.title}</h3>
              <p className="text-xs text-slate-400">{game.variantLabel}</p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                <Gamepad2 className="w-3.5 h-3.5" />
                Play Now
              </span>
              <span
                style={{ backgroundColor: game.accent }}
                className="w-2.5 h-2.5 rounded-sm opacity-80"
              />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

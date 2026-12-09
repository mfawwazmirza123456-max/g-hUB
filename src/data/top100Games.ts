export type GameGenre =
  | "All"
  | "Arcade"
  | "Puzzle"
  | "Strategy"
  | "Action"
  | "Word & Logic"
  | "Reflex"
  | "Retro";

export type EngineType =
  | "tetris"
  | "snake"
  | "puzzle2048"
  | "breakout"
  | "invaders"
  | "minesweeper"
  | "memory"
  | "checkers"
  | "wordguess"
  | "pong"
  | "connect4"
  | "flappy";

export interface ArcadeGame {
  rank: number;
  id: string;
  title: string;
  genre: Exclude<GameGenre, "All">;
  engine: EngineType;
  accent: string;
  speed: number;
  variantLabel: string;
}

const CATALOG_TEMPLATES: Array<{
  title: string;
  genre: Exclude<GameGenre, "All">;
  engine: EngineType;
  accent: string;
  speed: number;
  variantLabel: string;
}> = [
  { title: "Block Stack Classic", genre: "Puzzle", engine: "tetris", accent: "#f59e0b", speed: 1.0, variantLabel: "Standard 10×20" },
  { title: "Quantum 2048", genre: "Puzzle", engine: "puzzle2048", accent: "#10b981", speed: 1.0, variantLabel: "4×4 Merge" },
  { title: "Neon Serpent", genre: "Retro", engine: "snake", accent: "#38bdf8", speed: 1.0, variantLabel: "Classic Arena" },
  { title: "Starwave Invaders", genre: "Action", engine: "invaders", accent: "#fb7185", speed: 1.0, variantLabel: "Fleet Defense" },
  { title: "Grand Checkers Duel", genre: "Strategy", engine: "checkers", accent: "#f59e0b", speed: 1.0, variantLabel: "vs Tactical Bot" },
  { title: "Ricochet Breaker", genre: "Arcade", engine: "breakout", accent: "#22d3ee", speed: 1.0, variantLabel: "5-Row Prism" },
  { title: "Lexicon 5-Letter Vault", genre: "Word & Logic", engine: "wordguess", accent: "#34d399", speed: 1.0, variantLabel: "6 Attempts" },
  { title: "Minefield Recon", genre: "Word & Logic", engine: "minesweeper", accent: "#fbbf24", speed: 1.0, variantLabel: "9×9 Grid" },
  { title: "Gravity Four-In-Row", genre: "Strategy", engine: "connect4", accent: "#f43f5e", speed: 1.0, variantLabel: "vs Smart Bot" },
  { title: "Skyline Jet Dash", genre: "Reflex", engine: "flappy", accent: "#38bdf8", speed: 1.0, variantLabel: "Precision Flight" },
  { title: "Cyber Rally Pong", genre: "Arcade", engine: "pong", accent: "#a3e635", speed: 1.0, variantLabel: "First to 7" },
  { title: "Icon Matrix Pairs", genre: "Puzzle", engine: "memory", accent: "#c084fc", speed: 1.0, variantLabel: "16-Tile Deck" },
];

const ADJECTIVES = [
  "Hyper", "Apex", "Solar", "Shadow", "Cobalt", "Velvet", "Crimson", "Emerald", "Turbo",
];

const SUFFIXES = [
  "Overdrive", "Edition", "Blitz", "Odyssey", "Zero", "Deluxe", "Prime", "Tournament", "Legacy",
];

function buildTop100Games(): ArcadeGame[] {
  const list: ArcadeGame[] = [];
  for (let i = 0; i < 100; i++) {
    const base = CATALOG_TEMPLATES[i % CATALOG_TEMPLATES.length];
    const tier = Math.floor(i / CATALOG_TEMPLATES.length);
    const title =
      tier === 0
        ? base.title
        : `${ADJECTIVES[(i + tier) % ADJECTIVES.length]} ${base.title.split(" ")[0]} ${SUFFIXES[(i * 3 + tier) % SUFFIXES.length]}`;
    const speed = Number((1 + (tier % 4) * 0.18).toFixed(2));
    list.push({
      rank: i + 1,
      id: `game-${i + 1}`,
      title,
      genre: base.genre,
      engine: base.engine,
      accent: base.accent,
      speed,
      variantLabel: tier === 0 ? base.variantLabel : `${speed}× Speed Mode`,
    });
  }
  return list;
}

export const TOP_100_GAMES: ArcadeGame[] = buildTop100Games();

export const GAME_GENRES: GameGenre[] = [
  "All",
  "Arcade",
  "Puzzle",
  "Strategy",
  "Action",
  "Word & Logic",
  "Reflex",
  "Retro",
];

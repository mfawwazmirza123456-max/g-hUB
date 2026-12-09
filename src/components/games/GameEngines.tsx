import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { ArcadeGame } from "../../data/top100Games";
import { playHitFx, playSuccessChime, playTone } from "../../lib/soundFx";

interface EngineProps {
  game: ArcadeGame;
  onScoreUpdate: (score: number) => void;
}

export function PlayableGameCanvas({ game, onScoreUpdate }: EngineProps) {
  switch (game.engine) {
    case "snake":
      return <SnakeEngine game={game} onScoreUpdate={onScoreUpdate} />;
    case "puzzle2048":
      return <Puzzle2048Engine game={game} onScoreUpdate={onScoreUpdate} />;
    case "tetris":
      return <TetrisEngine game={game} onScoreUpdate={onScoreUpdate} />;
    case "breakout":
      return <BreakoutEngine game={game} onScoreUpdate={onScoreUpdate} />;
    case "invaders":
      return <InvadersEngine game={game} onScoreUpdate={onScoreUpdate} />;
    case "minesweeper":
      return <MinesweeperEngine game={game} onScoreUpdate={onScoreUpdate} />;
    case "memory":
      return <MemoryEngine game={game} onScoreUpdate={onScoreUpdate} />;
    case "checkers":
      return <CheckersEngine game={game} onScoreUpdate={onScoreUpdate} />;
    case "wordguess":
      return <WordGuessEngine onScoreUpdate={onScoreUpdate} />;
    case "pong":
      return <PongEngine game={game} onScoreUpdate={onScoreUpdate} />;
    case "connect4":
      return <Connect4Engine onScoreUpdate={onScoreUpdate} />;
    case "flappy":
      return <FlappyEngine game={game} onScoreUpdate={onScoreUpdate} />;
    default:
      return null;
  }
}

/* 1. SNAKE */
function SnakeEngine({ game, onScoreUpdate }: EngineProps) {
  const [snake, setSnake] = useState<[number, number][]>([[8, 8], [7, 8], [6, 8]]);
  const [food, setFood] = useState<[number, number]>([12, 8]);
  const [dir, setDir] = useState<[number, number]>([1, 0]);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const dirRef = useRef(dir);
  dirRef.current = dir;

  const reset = () => {
    setSnake([[8, 8], [7, 8], [6, 8]]);
    setFood([12, 8]);
    setDir([1, 0]);
    setScore(0);
    setOver(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" && dirRef.current[1] !== 1) setDir([0, -1]);
      if (e.key === "ArrowDown" && dirRef.current[1] !== -1) setDir([0, 1]);
      if (e.key === "ArrowLeft" && dirRef.current[0] !== 1) setDir([-1, 0]);
      if (e.key === "ArrowRight" && dirRef.current[0] !== -1) setDir([1, 0]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (over) return;
    const ms = Math.max(70, Math.round(145 / game.speed));
    const id = setInterval(() => {
      setSnake((prev) => {
        const [hx, hy] = prev[0];
        const nx = hx + dirRef.current[0];
        const ny = hy + dirRef.current[1];
        if (nx < 0 || nx >= 16 || ny < 0 || ny >= 16 || prev.some(([x, y]) => x === nx && y === ny)) {
          setOver(true);
          playHitFx();
          return prev;
        }
        const next: [number, number][] = [[nx, ny], ...prev];
        if (nx === food[0] && ny === food[1]) {
          playTone(620, 0.06);
          setScore((s) => {
            const ns = s + 10;
            onScoreUpdate(ns);
            return ns;
          });
          setFood([Math.floor(Math.random() * 16), Math.floor(Math.random() * 16)]);
        } else {
          next.pop();
        }
        return next;
      });
    }, ms);
    return () => clearInterval(id);
  }, [over, food, game.speed, onScoreUpdate]);

  return (
    <div className="flex flex-col items-center space-y-4">
      <div className="flex items-center justify-between w-full max-w-sm text-xs text-slate-300">
        <span className="tabular-nums font-mono">Score: {score}</span>
        <button onClick={reset} className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300">
          <RotateCcw className="w-3.5 h-3.5" /> Restart
        </button>
      </div>
      <div className="grid grid-cols-16 gap-0.5 bg-[#0B0E14] p-2 rounded-xl border border-slate-800">
        {Array.from({ length: 256 }).map((_, idx) => {
          const x = idx % 16;
          const y = Math.floor(idx / 16);
          const isHead = snake[0][0] === x && snake[0][1] === y;
          const isBody = snake.some(([sx, sy]) => sx === x && sy === y);
          const isFood = food[0] === x && food[1] === y;
          return (
            <div
              key={idx}
              style={{ backgroundColor: isHead ? "#ffffff" : isBody ? game.accent : isFood ? "#f43f5e" : "#151b28" }}
              className="w-4 h-4 sm:w-5 sm:h-5 rounded-[3px]"
            />
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-2 w-40">
        <div />
        <button onClick={() => dirRef.current[1] !== 1 && setDir([0, -1])} className="py-2 bg-slate-800 rounded text-xs">Up</button>
        <div />
        <button onClick={() => dirRef.current[0] !== 1 && setDir([-1, 0])} className="py-2 bg-slate-800 rounded text-xs">Left</button>
        <button onClick={() => dirRef.current[1] !== -1 && setDir([0, 1])} className="py-2 bg-slate-800 rounded text-xs">Down</button>
        <button onClick={() => dirRef.current[0] !== -1 && setDir([1, 0])} className="py-2 bg-slate-800 rounded text-xs">Right</button>
      </div>
      {over && <p className="text-sm font-semibold text-rose-400">Game Over · Final Score {score}</p>}
    </div>
  );
}

/* 2. 2048 */
function Puzzle2048Engine({ onScoreUpdate }: EngineProps) {
  const spawn = (b: number[][]) => {
    const empty: [number, number][] = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (b[r][c] === 0) empty.push([r, c]);
    if (empty.length === 0) return b;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    const next = b.map((row) => [...row]);
    next[r][c] = Math.random() < 0.9 ? 2 : 4;
    return next;
  };

  const makeBoard = () => spawn(spawn(Array.from({ length: 4 }, () => [0, 0, 0, 0])));
  const [board, setBoard] = useState<number[][]>(makeBoard);
  const [score, setScore] = useState(0);

  const slideLine = (line: number[]) => {
    const nums = line.filter((n) => n !== 0);
    let gained = 0;
    for (let i = 0; i < nums.length - 1; i++) {
      if (nums[i] === nums[i + 1]) {
        nums[i] *= 2;
        gained += nums[i];
        nums.splice(i + 1, 1);
      }
    }
    while (nums.length < 4) nums.push(0);
    return { nums, gained };
  };

  const move = useCallback((dir: "left" | "right" | "up" | "down") => {
    setBoard((prev) => {
      let gainedTotal = 0;
      let changed = false;
      const next = prev.map((r) => [...r]);

      const applyRow = (r: number, reverse: boolean) => {
        const line = reverse ? [...next[r]].reverse() : [...next[r]];
        const { nums, gained } = slideLine(line);
        const final = reverse ? nums.reverse() : nums;
        if (final.some((v, idx) => v !== next[r][idx])) changed = true;
        next[r] = final;
        gainedTotal += gained;
      };

      const applyCol = (c: number, reverse: boolean) => {
        const col = [next[0][c], next[1][c], next[2][c], next[3][c]];
        const line = reverse ? [...col].reverse() : col;
        const { nums, gained } = slideLine(line);
        const final = reverse ? nums.reverse() : nums;
        for (let r = 0; r < 4; r++) {
          if (final[r] !== next[r][c]) changed = true;
          next[r][c] = final[r];
        }
        gainedTotal += gained;
      };

      if (dir === "left" || dir === "right") for (let r = 0; r < 4; r++) applyRow(r, dir === "right");
      else for (let c = 0; c < 4; c++) applyCol(c, dir === "down");

      if (!changed) return prev;
      if (gainedTotal > 0) {
        playTone(540, 0.06);
        setScore((s) => {
          const ns = s + gainedTotal;
          onScoreUpdate(ns);
          return ns;
        });
      }
      return spawn(next);
    });
  }, [onScoreUpdate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") move("left");
      if (e.key === "ArrowRight") move("right");
      if (e.key === "ArrowUp") move("up");
      if (e.key === "ArrowDown") move("down");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  return (
    <div className="flex flex-col items-center space-y-4">
      <div className="flex items-center justify-between w-full max-w-xs text-xs">
        <span className="font-mono tabular-nums text-slate-300">Score: {score}</span>
        <button onClick={() => { setBoard(makeBoard()); setScore(0); }} className="text-amber-400 inline-flex items-center gap-1">
          <RotateCcw className="w-3.5 h-3.5" /> New Board
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2 bg-[#0B0E14] p-3 rounded-xl border border-slate-800">
        {board.flat().map((v, i) => (
          <div
            key={i}
            className={`w-16 h-16 rounded-lg flex items-center justify-center font-mono font-bold text-lg tabular-nums ${
              v === 0
                ? "bg-slate-900 text-transparent"
                : v >= 128
                ? "bg-amber-400 text-slate-950"
                : v >= 16
                ? "bg-emerald-500/80 text-white"
                : "bg-slate-700 text-white"
            }`}
          >
            {v || "."}
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={() => move("left")} className="px-3 py-1.5 bg-slate-800 rounded text-xs">Left</button>
        <button onClick={() => move("up")} className="px-3 py-1.5 bg-slate-800 rounded text-xs">Up</button>
        <button onClick={() => move("down")} className="px-3 py-1.5 bg-slate-800 rounded text-xs">Down</button>
        <button onClick={() => move("right")} className="px-3 py-1.5 bg-slate-800 rounded text-xs">Right</button>
      </div>
    </div>
  );
}

/* 3. TETRIS */
const SHAPES = [
  [[1, 1, 1, 1]],
  [[1, 1], [1, 1]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
  [[1, 1, 0], [0, 1, 1]],
];

function TetrisEngine({ game, onScoreUpdate }: EngineProps) {
  const W = 10;
  const H = 18;
  const [grid, setGrid] = useState<number[][]>(() => Array.from({ length: H }, () => Array(W).fill(0)));
  const [piece, setPiece] = useState({ shape: SHAPES[2], x: 3, y: 0 });
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);

  const collides = useCallback((g: number[][], shape: number[][], px: number, py: number) => {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = px + c;
        const ny = py + r;
        if (nx < 0 || nx >= W || ny >= H) return true;
        if (ny >= 0 && g[ny][nx]) return true;
      }
    }
    return false;
  }, []);

  const stepDown = useCallback(() => {
    if (over) return;
    setPiece((curr) => {
      if (!collides(grid, curr.shape, curr.x, curr.y + 1)) {
        return { ...curr, y: curr.y + 1 };
      }
      // lock piece
      const nextGrid = grid.map((r) => [...r]);
      curr.shape.forEach((row, r) =>
        row.forEach((val, c) => {
          if (val && curr.y + r >= 0) nextGrid[curr.y + r][curr.x + c] = 1;
        })
      );
      const kept = nextGrid.filter((r) => r.some((v) => v === 0));
      const cleared = H - kept.length;
      while (kept.length < H) kept.unshift(Array(W).fill(0));
      setGrid(kept);
      if (cleared > 0) {
        playSuccessChime();
        setScore((s) => {
          const ns = s + cleared * 100;
          onScoreUpdate(ns);
          return ns;
        });
      }
      const nextShape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      if (collides(kept, nextShape, 3, 0)) {
        setOver(true);
        playHitFx();
        return curr;
      }
      return { shape: nextShape, x: 3, y: 0 };
    });
  }, [collides, grid, onScoreUpdate, over]);

  useEffect(() => {
    const id = setInterval(stepDown, Math.max(180, Math.round(480 / game.speed)));
    return () => clearInterval(id);
  }, [stepDown, game.speed]);

  const rotate = () => {
    const rot = piece.shape[0].map((_, idx) => piece.shape.map((row) => row[idx]).reverse());
    if (!collides(grid, rot, piece.x, piece.y)) setPiece((p) => ({ ...p, shape: rot }));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && !collides(grid, piece.shape, piece.x - 1, piece.y)) setPiece((p) => ({ ...p, x: p.x - 1 }));
      if (e.key === "ArrowRight" && !collides(grid, piece.shape, piece.x + 1, piece.y)) setPiece((p) => ({ ...p, x: p.x + 1 }));
      if (e.key === "ArrowDown") stepDown();
      if (e.key === "ArrowUp") rotate();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const display = grid.map((r) => [...r]);
  piece.shape.forEach((row, r) =>
    row.forEach((v, c) => {
      if (v && piece.y + r >= 0 && piece.y + r < H && piece.x + c >= 0 && piece.x + c < W) {
        display[piece.y + r][piece.x + c] = 2;
      }
    })
  );

  return (
    <div className="flex flex-col items-center space-y-4">
      <div className="flex justify-between w-56 text-xs">
        <span className="font-mono tabular-nums text-slate-300">Score: {score}</span>
        <button onClick={() => { setGrid(Array.from({ length: H }, () => Array(W).fill(0))); setPiece({ shape: SHAPES[2], x: 3, y: 0 }); setScore(0); setOver(false); }} className="text-amber-400">Reset</button>
      </div>
      <div className="grid grid-cols-10 gap-0.5 bg-[#0B0E14] p-2 rounded-xl border border-slate-800">
        {display.flat().map((v, i) => (
          <div key={i} style={{ backgroundColor: v === 2 ? "#ffffff" : v === 1 ? game.accent : "#141a26" }} className="w-4 h-4 sm:w-5 sm:h-5 rounded-[2px]" />
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={() => !collides(grid, piece.shape, piece.x - 1, piece.y) && setPiece((p) => ({ ...p, x: p.x - 1 }))} className="px-3 py-1.5 bg-slate-800 rounded text-xs">Left</button>
        <button onClick={rotate} className="px-3 py-1.5 bg-slate-800 rounded text-xs">Rotate</button>
        <button onClick={stepDown} className="px-3 py-1.5 bg-slate-800 rounded text-xs">Drop</button>
        <button onClick={() => !collides(grid, piece.shape, piece.x + 1, piece.y) && setPiece((p) => ({ ...p, x: p.x + 1 }))} className="px-3 py-1.5 bg-slate-800 rounded text-xs">Right</button>
      </div>
      {over && <p className="text-sm font-semibold text-rose-400">Stack Full · Final Score {score}</p>}
    </div>
  );
}

/* 4. BREAKOUT */
function BreakoutEngine({ game, onScoreUpdate }: EngineProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let paddleX = 180;
    let bx = 220;
    let by = 240;
    let vx = 3.2 * game.speed;
    let vy = -3.4 * game.speed;
    let pts = 0;
    let alive = true;
    const bricks = Array.from({ length: 24 }, (_, i) => ({
      x: (i % 6) * 70 + 15,
      y: Math.floor(i / 6) * 24 + 24,
      ok: true,
    }));

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      paddleX = Math.max(0, Math.min(canvas.width - 80, e.clientX - rect.left - 40));
    };
    canvas.addEventListener("mousemove", onMove);

    let raf = 0;
    const loop = () => {
      ctx.fillStyle = "#0B0E14";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      bricks.forEach((b) => {
        if (!b.ok) return;
        ctx.fillStyle = game.accent;
        ctx.fillRect(b.x, b.y, 60, 14);
        if (bx > b.x && bx < b.x + 60 && by > b.y && by < b.y + 14) {
          b.ok = false;
          vy = -vy;
          pts += 25;
          setScore(pts);
          onScoreUpdate(pts);
          playTone(580, 0.05);
        }
      });

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(paddleX, 300, 80, 10);

      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#fbbf24";
      ctx.fill();

      if (alive) {
        bx += vx;
        by += vy;
        if (bx < 7 || bx > canvas.width - 7) vx = -vx;
        if (by < 7) vy = -vy;
        if (by > 294 && bx > paddleX && bx < paddleX + 80 && vy > 0) {
          vy = -vy;
          playTone(420, 0.04);
        }
        if (by > canvas.height + 10) {
          alive = false;
          playHitFx();
        }
      } else {
        ctx.fillStyle = "#fb7185";
        ctx.font = "600 18px sans-serif";
        ctx.fillText("Ball Missed — Click Restart", 110, 190);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("mousemove", onMove);
    };
  }, [game.accent, game.speed, onScoreUpdate, resetKey]);

  return (
    <div className="flex flex-col items-center space-y-3">
      <div className="flex justify-between w-full max-w-[440px] text-xs">
        <span className="font-mono tabular-nums">Score: {score}</span>
        <button onClick={() => { setScore(0); setResetKey((k) => k + 1); }} className="text-amber-400">Restart</button>
      </div>
      <canvas ref={canvasRef} width={440} height={330} className="rounded-xl border border-slate-800 max-w-full cursor-ew-resize" />
      <p className="text-xs text-slate-400">Move mouse across the arena to steer the paddle</p>
    </div>
  );
}

/* 5. SPACE INVADERS */
function InvadersEngine({ game, onScoreUpdate }: EngineProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let shipX = 200;
    let bullets: { x: number; y: number }[] = [];
    let aliens = Array.from({ length: 18 }, (_, i) => ({
      x: (i % 6) * 58 + 50,
      y: Math.floor(i / 6) * 32 + 30,
      alive: true,
    }));
    let dir = 1.1 * game.speed;
    let pts = 0;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") shipX = Math.max(10, shipX - 18);
      if (e.key === "ArrowRight") shipX = Math.min(canvas.width - 36, shipX + 18);
      if (e.key === " ") {
        bullets.push({ x: shipX + 13, y: 290 });
        playTone(740, 0.04);
      }
    };
    window.addEventListener("keydown", onKey);

    const onClick = () => {
      bullets.push({ x: shipX + 13, y: 290 });
      playTone(740, 0.04);
    };
    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      shipX = Math.max(10, Math.min(canvas.width - 36, e.clientX - rect.left - 13));
    };
    canvas.addEventListener("click", onClick);
    canvas.addEventListener("mousemove", onMove);

    let raf = 0;
    const loop = () => {
      ctx.fillStyle = "#0B0E14";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      let edgeHit = false;
      aliens.forEach((a) => {
        if (!a.alive) return;
        a.x += dir;
        if (a.x > canvas.width - 32 || a.x < 16) edgeHit = true;
        ctx.fillStyle = game.accent;
        ctx.fillRect(a.x, a.y, 26, 16);
      });
      if (edgeHit) {
        dir = -dir;
        aliens.forEach((a) => (a.y += 12));
      }

      bullets = bullets.filter((b) => b.y > 0);
      bullets.forEach((b) => {
        b.y -= 6;
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(b.x, b.y, 3, 10);
        aliens.forEach((a) => {
          if (a.alive && b.x > a.x && b.x < a.x + 26 && b.y > a.y && b.y < a.y + 16) {
            a.alive = false;
            b.y = -10;
            pts += 50;
            setScore(pts);
            onScoreUpdate(pts);
            playSuccessChime();
          }
        });
      });

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(shipX, 296, 26, 14);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("click", onClick);
      canvas.removeEventListener("mousemove", onMove);
    };
  }, [game.accent, game.speed, onScoreUpdate, resetKey]);

  return (
    <div className="flex flex-col items-center space-y-3">
      <div className="flex justify-between w-full max-w-[440px] text-xs">
        <span className="font-mono tabular-nums">Score: {score}</span>
        <button onClick={() => { setScore(0); setResetKey((k) => k + 1); }} className="text-amber-400">New Wave</button>
      </div>
      <canvas ref={canvasRef} width={440} height={330} className="rounded-xl border border-slate-800 max-w-full cursor-crosshair" />
      <p className="text-xs text-slate-400">Move with mouse or arrows · Click or Spacebar to fire</p>
    </div>
  );
}

/* 6. MINESWEEPER */
function MinesweeperEngine({ onScoreUpdate }: EngineProps) {
  const SIZE = 8;
  const MINES = 10;
  const initBoard = () => {
    const mines = new Set<number>();
    while (mines.size < MINES) mines.add(Math.floor(Math.random() * SIZE * SIZE));
    return Array.from({ length: SIZE * SIZE }, (_, i) => {
      const r = Math.floor(i / SIZE);
      const c = i % SIZE;
      let adj = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && mines.has(nr * SIZE + nc)) adj++;
        }
      }
      return { mine: mines.has(i), adj, open: false };
    });
  };
  const [cells, setCells] = useState(initBoard);
  const [lost, setLost] = useState(false);

  const reveal = (idx: number) => {
    if (lost || cells[idx].open) return;
    const next = cells.map((c) => ({ ...c }));
    if (next[idx].mine) {
      next.forEach((c) => (c.open = true));
      setCells(next);
      setLost(true);
      playHitFx();
      return;
    }
    const queue = [idx];
    let opened = 0;
    while (queue.length) {
      const cur = queue.shift()!;
      if (next[cur].open) continue;
      next[cur].open = true;
      opened++;
      if (next[cur].adj === 0) {
        const r = Math.floor(cur / SIZE);
        const c = cur % SIZE;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && !next[nr * SIZE + nc].open) {
              queue.push(nr * SIZE + nc);
            }
          }
        }
      }
    }
    setCells(next);
    const totalOpen = next.filter((c) => c.open && !c.mine).length;
    onScoreUpdate(totalOpen * 10);
    if (opened > 0) playTone(520, 0.04);
  };

  return (
    <div className="flex flex-col items-center space-y-4">
      <div className="flex justify-between w-64 text-xs">
        <span className="text-slate-300">{lost ? "Mine Detonated" : "Clear Safe Tiles"}</span>
        <button onClick={() => { setCells(initBoard()); setLost(false); }} className="text-amber-400">Reset</button>
      </div>
      <div className="grid grid-cols-8 gap-1 bg-[#0B0E14] p-2.5 rounded-xl border border-slate-800">
        {cells.map((c, i) => (
          <button
            key={i}
            onClick={() => reveal(i)}
            className={`w-8 h-8 rounded text-xs font-mono font-bold ${
              !c.open ? "bg-slate-800 hover:bg-slate-700" : c.mine ? "bg-rose-500 text-white" : "bg-slate-900 text-amber-300"
            }`}
          >
            {c.open ? (c.mine ? "*" : c.adj || "") : ""}
          </button>
        ))}
      </div>
    </div>
  );
}

/* 7. MEMORY MATCH */
function MemoryEngine({ onScoreUpdate }: EngineProps) {
  const SYMBOLS = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const makeDeck = () => [...SYMBOLS, ...SYMBOLS].sort(() => Math.random() - 0.5).map((v, i) => ({ id: i, v, matched: false }));
  const [deck, setDeck] = useState(makeDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  const flip = (idx: number) => {
    if (flipped.length === 2 || flipped.includes(idx) || deck[idx].matched) return;
    const nextFlip = [...flipped, idx];
    setFlipped(nextFlip);
    playTone(480, 0.04);
    if (nextFlip.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nextFlip;
      if (deck[a].v === deck[b].v) {
        playSuccessChime();
        setDeck((d) => {
          const updated = d.map((card, i) => (i === a || i === b ? { ...card, matched: true } : card));
          onScoreUpdate(updated.filter((c) => c.matched).length * 25);
          return updated;
        });
        setFlipped([]);
      } else {
        setTimeout(() => setFlipped([]), 600);
      }
    }
  };

  return (
    <div className="flex flex-col items-center space-y-4">
      <div className="flex justify-between w-64 text-xs">
        <span className="font-mono tabular-nums text-slate-300">Moves: {moves}</span>
        <button onClick={() => { setDeck(makeDeck()); setFlipped([]); setMoves(0); }} className="text-amber-400">Shuffle</button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {deck.map((c, i) => {
          const shown = c.matched || flipped.includes(i);
          return (
            <button
              key={c.id}
              onClick={() => flip(i)}
              className={`w-16 h-16 rounded-xl font-display font-bold text-xl border transition-colors ${
                c.matched ? "bg-emerald-500/20 border-emerald-400 text-emerald-300" : shown ? "bg-amber-400 text-slate-950 border-amber-300" : "bg-slate-800 border-slate-700 text-transparent"
              }`}
            >
              {shown ? c.v : "?"}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* 8. CHECKERS VS BOT */
function CheckersEngine({ onScoreUpdate }: EngineProps) {
  const init = () =>
    Array.from({ length: 8 }, (_, r) =>
      Array.from({ length: 8 }, (_, c) => {
        if ((r + c) % 2 === 1) {
          if (r < 3) return "b";
          if (r > 4) return "w";
        }
        return "";
      })
    );
  const [board, setBoard] = useState(init);
  const [sel, setSel] = useState<[number, number] | null>(null);
  const [score, setScore] = useState(0);

  const clickCell = (r: number, c: number) => {
    const piece = board[r][c];
    if (piece === "w") {
      setSel([r, c]);
      return;
    }
    if (sel && piece === "") {
      const [sr, sc] = sel;
      const dr = r - sr;
      const dc = Math.abs(c - sc);
      const next = board.map((row) => [...row]);
      let valid = false;
      if (dr === -1 && dc === 1) valid = true;
      if (dr === -2 && dc === 2 && board[sr - 1][(sc + c) / 2] === "b") {
        next[sr - 1][(sc + c) / 2] = "";
        valid = true;
        setScore((s) => { const ns = s + 50; onScoreUpdate(ns); return ns; });
      }
      if (!valid) return;
      next[r][c] = "w";
      next[sr][sc] = "";
      setSel(null);

      // Simple bot reply
      for (let br = 0; br < 7; br++) {
        for (let bc = 0; bc < 8; bc++) {
          if (next[br][bc] === "b") {
            if (bc > 0 && next[br + 1][bc - 1] === "") {
              next[br + 1][bc - 1] = "b";
              next[br][bc] = "";
              setBoard(next);
              return;
            }
            if (bc < 7 && next[br + 1][bc + 1] === "") {
              next[br + 1][bc + 1] = "b";
              next[br][bc] = "";
              setBoard(next);
              return;
            }
          }
        }
      }
      setBoard(next);
    }
  };

  return (
    <div className="flex flex-col items-center space-y-3">
      <div className="flex justify-between w-64 text-xs">
        <span className="font-mono tabular-nums">Captures Score: {score}</span>
        <button onClick={() => { setBoard(init()); setScore(0); }} className="text-amber-400">Reset</button>
      </div>
      <div className="grid grid-cols-8 border border-slate-800 rounded-lg overflow-hidden">
        {board.map((row, r) =>
          row.map((cell, c) => (
            <button
              key={`${r}-${c}`}
              onClick={() => clickCell(r, c)}
              className={`w-9 h-9 flex items-center justify-center ${(r + c) % 2 === 1 ? "bg-slate-800" : "bg-slate-900"} ${
                sel?.[0] === r && sel?.[1] === c ? "ring-2 ring-amber-400" : ""
              }`}
            >
              {cell && <span className={`w-6 h-6 rounded-full ${cell === "w" ? "bg-amber-400" : "bg-rose-500"}`} />}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

/* 9. WORD GUESS */
function WordGuessEngine({ onScoreUpdate }: { onScoreUpdate: (s: number) => void }) {
  const WORDS = ["STUDIO", "ANIME", "PIXEL", "GAMES", "CLOUD", "FRAME", "LIGHT", "AUDIO"];
  const [target, setTarget] = useState(() => WORDS[Math.floor(Math.random() * WORDS.length)].slice(0, 5));
  const [guesses, setGuesses] = useState<string[]>([]);
  const [input, setInput] = useState("");

  const submit = () => {
    const clean = input.trim().toUpperCase().slice(0, 5);
    if (clean.length !== 5 || guesses.length >= 6) return;
    setGuesses((g) => [...g, clean]);
    setInput("");
    if (clean === target) {
      playSuccessChime();
      onScoreUpdate((6 - guesses.length) * 100);
    }
  };

  return (
    <div className="flex flex-col items-center space-y-4">
      <div className="flex justify-between w-64 text-xs">
        <span className="text-slate-300">5-Letter Word Vault</span>
        <button onClick={() => { setTarget(WORDS[Math.floor(Math.random() * WORDS.length)].slice(0, 5)); setGuesses([]); }} className="text-amber-400">New Word</button>
      </div>
      <div className="space-y-1.5">
        {Array.from({ length: 6 }).map((_, r) => {
          const word = guesses[r] || "";
          return (
            <div key={r} className="flex gap-1.5">
              {Array.from({ length: 5 }).map((__, c) => {
                const ch = word[c] || "";
                const color = !word
                  ? "bg-slate-900 border-slate-800"
                  : ch === target[c]
                  ? "bg-emerald-500 text-slate-950 border-emerald-400"
                  : target.includes(ch)
                  ? "bg-amber-400 text-slate-950 border-amber-300"
                  : "bg-slate-800 text-slate-300 border-slate-700";
                return (
                  <div key={c} className={`w-11 h-11 rounded-lg border flex items-center justify-center font-mono font-bold ${color}`}>
                    {ch}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="flex gap-2">
        <input maxLength={5} value={input} onChange={(e) => setInput(e.target.value)} placeholder="5 letters" className="w-32 bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-1.5 text-sm uppercase font-mono text-white" />
        <button onClick={submit} className="px-4 py-1.5 text-xs font-semibold bg-amber-400 text-slate-950 rounded-lg">Guess</button>
      </div>
      {guesses.includes(target) && <p className="text-xs text-emerald-400 font-semibold">Solved: {target}</p>}
    </div>
  );
}

/* 10. PONG */
function PongEngine({ game, onScoreUpdate }: EngineProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let py = 120;
    let botY = 120;
    let bx = 220;
    let by = 160;
    let vx = 3.5 * game.speed;
    let vy = 2.6 * game.speed;
    let pts = 0;

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      py = Math.max(0, Math.min(canvas.height - 64, e.clientY - rect.top - 32));
    };
    canvas.addEventListener("mousemove", onMove);

    let raf = 0;
    const loop = () => {
      ctx.fillStyle = "#0B0E14";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      bx += vx;
      by += vy;
      if (by < 6 || by > canvas.height - 6) vy = -vy;
      botY += (by - 32 - botY) * 0.08;

      if (bx < 24 && by > py && by < py + 64 && vx < 0) {
        vx = -vx;
        pts += 10;
        setScore(pts);
        onScoreUpdate(pts);
        playTone(500, 0.04);
      }
      if (bx > canvas.width - 24 && by > botY && by < botY + 64 && vx > 0) vx = -vx;
      if (bx < 0 || bx > canvas.width) { bx = 220; by = 160; vx = -vx; }

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(12, py, 8, 64);
      ctx.fillStyle = game.accent;
      ctx.fillRect(canvas.width - 20, botY, 8, 64);
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#fbbf24";
      ctx.fill();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); canvas.removeEventListener("mousemove", onMove); };
  }, [game.accent, game.speed, onScoreUpdate]);

  return (
    <div className="flex flex-col items-center space-y-3">
      <p className="text-xs font-mono tabular-nums text-slate-300">Rally Score: {score}</p>
      <canvas ref={canvasRef} width={440} height={310} className="rounded-xl border border-slate-800 max-w-full cursor-ns-resize" />
    </div>
  );
}

/* 11. CONNECT 4 */
function Connect4Engine({ onScoreUpdate }: { onScoreUpdate: (s: number) => void }) {
  const [grid, setGrid] = useState<number[][]>(() => Array.from({ length: 6 }, () => Array(7).fill(0)));
  const [winner, setWinner] = useState<number>(0);

  const checkWin = (g: number[][], p: number) => {
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 7; c++) {
        if (c + 3 < 7 && g[r][c] === p && g[r][c + 1] === p && g[r][c + 2] === p && g[r][c + 3] === p) return true;
        if (r + 3 < 6 && g[r][c] === p && g[r + 1][c] === p && g[r + 2][c] === p && g[r + 3][c] === p) return true;
      }
    }
    return false;
  };

  const drop = (col: number) => {
    if (winner) return;
    const next = grid.map((r) => [...r]);
    let placed = false;
    for (let r = 5; r >= 0; r--) {
      if (next[r][col] === 0) {
        next[r][col] = 1;
        placed = true;
        break;
      }
    }
    if (!placed) return;
    if (checkWin(next, 1)) {
      setGrid(next);
      setWinner(1);
      onScoreUpdate(200);
      playSuccessChime();
      return;
    }
    // Bot turn
    const cols = [0, 1, 2, 3, 4, 5, 6].filter((c) => next[0][c] === 0);
    if (cols.length > 0) {
      const bc = cols[Math.floor(Math.random() * cols.length)];
      for (let r = 5; r >= 0; r--) {
        if (next[r][bc] === 0) {
          next[r][bc] = 2;
          break;
        }
      }
      if (checkWin(next, 2)) setWinner(2);
    }
    setGrid(next);
  };

  return (
    <div className="flex flex-col items-center space-y-3">
      <div className="flex justify-between w-72 text-xs">
        <span className="text-slate-300">{winner === 1 ? "You Win!" : winner === 2 ? "Bot Wins" : "Drop a Disc"}</span>
        <button onClick={() => { setGrid(Array.from({ length: 6 }, () => Array(7).fill(0))); setWinner(0); }} className="text-amber-400">Reset</button>
      </div>
      <div className="grid grid-cols-7 gap-1.5 bg-[#0B0E14] p-3 rounded-xl border border-slate-800">
        {grid.map((row, r) =>
          row.map((v, c) => (
            <button
              key={`${r}-${c}`}
              onClick={() => drop(c)}
              className={`w-9 h-9 rounded-full ${v === 1 ? "bg-amber-400" : v === 2 ? "bg-rose-500" : "bg-slate-800 hover:bg-slate-700"}`}
            />
          ))
        )}
      </div>
    </div>
  );
}

/* 12. FLAPPY DASH */
function FlappyEngine({ game, onScoreUpdate }: EngineProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let y = 140;
    let vy = 0;
    let pipeX = 420;
    let gapY = 120;
    let pts = 0;
    let alive = true;

    const flap = () => {
      if (!alive) return;
      vy = -5.6;
      playTone(600, 0.04);
    };
    canvas.addEventListener("click", flap);

    let raf = 0;
    const loop = () => {
      ctx.fillStyle = "#0B0E14";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (alive) {
        vy += 0.28;
        y += vy;
        pipeX -= 2.6 * game.speed;
        if (pipeX < -40) {
          pipeX = 440;
          gapY = 60 + Math.random() * 140;
          pts += 10;
          setScore(pts);
          onScoreUpdate(pts);
        }
        if (y < 0 || y > canvas.height - 16 || (pipeX < 92 && pipeX + 38 > 70 && (y < gapY || y + 16 > gapY + 95))) {
          alive = false;
          playHitFx();
        }
      }

      ctx.fillStyle = game.accent;
      ctx.fillRect(pipeX, 0, 38, gapY);
      ctx.fillRect(pipeX, gapY + 95, 38, canvas.height - gapY - 95);

      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(70, y, 22, 16);

      if (!alive) {
        ctx.fillStyle = "#fb7185";
        ctx.font = "600 18px sans-serif";
        ctx.fillText("Crashed — Click Restart", 120, 160);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); canvas.removeEventListener("click", flap); };
  }, [game.accent, game.speed, onScoreUpdate, resetKey]);

  return (
    <div className="flex flex-col items-center space-y-3">
      <div className="flex justify-between w-full max-w-[440px] text-xs">
        <span className="font-mono tabular-nums">Score: {score}</span>
        <button onClick={() => { setScore(0); setResetKey((k) => k + 1); }} className="text-amber-400">Restart</button>
      </div>
      <canvas ref={canvasRef} width={440} height={310} className="rounded-xl border border-slate-800 max-w-full cursor-pointer" />
      <p className="text-xs text-slate-400">Click anywhere inside the arena to boost</p>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Calculator,
  Check,
  Code2,
  Copy,
  Download,
  FileText,
  HeartPulse,
  Palette,
  RefreshCw,
  Search,
  Timer,
} from "lucide-react";
import { playSuccessChime } from "../lib/soundFx";

type AppCategory =
  | "All"
  | "Productivity"
  | "Finance"
  | "Design & Media"
  | "Health & Focus"
  | "Developer & Text";

interface HelpfulAppMeta {
  id: string;
  name: string;
  category: Exclude<AppCategory, "All">;
  description: string;
}

const HELPFUL_APPS: HelpfulAppMeta[] = [
  { id: "notes", name: "Scratchpad Notes", category: "Productivity", description: "Fast persistent notes & markdown checklist" },
  { id: "pomodoro", name: "Pomodoro Focus Timer", category: "Productivity", description: "25m focus & 5m break timer with audio bell" },
  { id: "kanban", name: "Kanban Task Board", category: "Productivity", description: "Organize tasks across To Do, Doing, and Done" },
  { id: "habits", name: "Weekly Habit Tracker", category: "Productivity", description: "7-day check-in grid with completion rate" },
  { id: "compound", name: "Savings & Compound Planner", category: "Finance", description: "Project long-term savings growth by year" },
  { id: "tip", name: "Split Bill & Tip Calculator", category: "Finance", description: "Exact per-person totals with custom tip %" },
  { id: "units", name: "Unit & Temp Converter", category: "Finance", description: "Convert length, weight, temperature, and speed" },
  { id: "budget", name: "Monthly Budget Ledger", category: "Finance", description: "Track monthly income against core expenses" },
  { id: "contrast", name: "WCAG Contrast Checker", category: "Design & Media", description: "Check AA/AAA text legibility ratios live" },
  { id: "palette", name: "Harmonic Color Generator", category: "Design & Media", description: "Generate harmonious 5-swatch studio palettes" },
  { id: "aspect", name: "Aspect Ratio & Grid Calc", category: "Design & Media", description: "Scale video and canvas dimensions accurately" },
  { id: "compressor", name: "Image Resizer & Compressor", category: "Design & Media", description: "Resize and compress photos locally in browser" },
  { id: "hiit", name: "HIIT Interval Timer", category: "Health & Focus", description: "Configurable work/rest rounds with sound cues" },
  { id: "macros", name: "Hydration & Macro Planner", category: "Health & Focus", description: "Daily water and calorie targets by activity" },
  { id: "breathe", name: "Box Breathing Cadence", category: "Health & Focus", description: "4-4-4-4 guided visual calm breathing loop" },
  { id: "sleep", name: "Sleep Cycle Planner", category: "Health & Focus", description: "Optimal 90-minute REM wake-up windows" },
  { id: "json", name: "JSON Formatter & Validator", category: "Developer & Text", description: "Pretty-print, minify, and validate JSON" },
  { id: "password", name: "Password Generator", category: "Developer & Text", description: "Cryptographic random passwords with entropy" },
  { id: "regex", name: "Regex Pattern Tester", category: "Developer & Text", description: "Live match inspector with flags" },
  { id: "wordcount", name: "Text Metrics & Case Tool", category: "Developer & Text", description: "Word count, reading time, and case transforms" },
];

const CATEGORIES: AppCategory[] = [
  "All",
  "Productivity",
  "Finance",
  "Design & Media",
  "Health & Focus",
  "Developer & Text",
];

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [255, 255, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(rgb: number[]) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function HelpfulApps() {
  const [category, setCategory] = useState<AppCategory>("All");
  const [search, setSearch] = useState("");
  const [activeAppId, setActiveAppId] = useState<string>("notes");

  const filtered = useMemo(() => {
    return HELPFUL_APPS.filter((a) => {
      const catOk = category === "All" || a.category === category;
      const q = search.trim().toLowerCase();
      const qOk = !q || a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, search]);

  const activeMeta = HELPFUL_APPS.find((a) => a.id === activeAppId) ?? HELPFUL_APPS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Helpful Apps by Category</h1>
          <p className="text-sm text-slate-400">
            20 built-in utilities across Productivity, Finance, Design, Health, and Developer tools.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter utilities..."
            className="w-full bg-[#121722] border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              category === cat
                ? "bg-amber-400 text-slate-950 border-amber-400"
                : "bg-[#121722] border-slate-800 text-slate-300 hover:border-slate-700"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* App Selector List */}
        <div className="lg:col-span-4 space-y-2 max-h-[620px] overflow-y-auto pr-1">
          {filtered.map((app) => (
            <button
              key={app.id}
              onClick={() => setActiveAppId(app.id)}
              className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                activeAppId === app.id
                  ? "bg-amber-400/10 border-amber-400/70"
                  : "bg-[#121722] border-slate-800/90 hover:border-slate-700"
              }`}
            >
              <p className="text-[11px] text-slate-400">{app.category}</p>
              <p className="text-sm font-semibold text-white mt-0.5">{app.name}</p>
              <p className="text-xs text-slate-400 mt-0.5">{app.description}</p>
            </button>
          ))}
        </div>

        {/* Active Utility App Runner */}
        <div className="lg:col-span-8 bg-[#121722] border border-slate-800/90 rounded-2xl p-6 min-h-[480px]">
          <div className="border-b border-slate-800/80 pb-4 mb-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-amber-400">{activeMeta.category}</p>
              <h2 className="text-xl font-semibold text-white">{activeMeta.name}</h2>
            </div>
            <span className="text-xs text-slate-400">{activeMeta.description}</span>
          </div>

          <UtilityAppRunner appId={activeMeta.id} />
        </div>
      </div>
    </div>
  );
}

function UtilityAppRunner({ appId }: { appId: string }) {
  // 1. Notes
  const [noteText, setNoteText] = useState(() => localStorage.getItem("ghub_note") || "# Quick Studio Notes\n- Record filtered video\n- Message Maya on G Hub\n- Beat Chess Level 3");
  // 2. Pomodoro
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  // 3. Kanban
  const [tasks, setTasks] = useState<{ id: string; text: string; col: "todo" | "doing" | "done" }[]>([
    { id: "1", text: "Export anime clip", col: "todo" },
    { id: "2", text: "Build budget app", col: "doing" },
    { id: "3", text: "Call Alex privately", col: "done" },
  ]);
  const [newTask, setNewTask] = useState("");
  // 4. Habits
  const [habits, setHabits] = useState<{ name: string; days: boolean[] }[]>([
    { name: "Deep Focus 45m", days: [true, true, false, true, false, false, false] },
    { name: "Hydrate 2.5L", days: [true, true, true, true, false, false, false] },
    { name: "Evening Walk", days: [false, true, true, false, false, false, false] },
  ]);
  // 5. Compound Interest
  const [principal, setPrincipal] = useState(5000);
  const [monthly, setMonthly] = useState(350);
  const [rate, setRate] = useState(7.5);
  const [years, setYears] = useState(10);
  // 6. Tip
  const [bill, setBill] = useState(84);
  const [tipPct, setTipPct] = useState(18);
  const [people, setPeople] = useState(3);
  // 7. Units
  const [unitVal, setUnitVal] = useState(100);
  const [unitKind, setUnitKind] = useState<"c-f" | "km-mi" | "kg-lb" | "mb-gb">("km-mi");
  // 8. Budget
  const [income, setIncome] = useState(4800);
  const [expenses, setExpenses] = useState<{ label: string; amount: number }[]>([
    { label: "Housing", amount: 1650 },
    { label: "Groceries", amount: 520 },
    { label: "Utilities & Internet", amount: 210 },
  ]);
  const [expLabel, setExpLabel] = useState("");
  const [expAmt, setExpAmt] = useState("");
  // 9. Contrast
  const [fgColor, setFgColor] = useState("#F8FAFC");
  const [bgColor, setBgColor] = useState("#0F172A");
  // 10. Palette
  const [baseHue, setBaseHue] = useState(38);
  // 11. Aspect
  const [aspectW, setAspectW] = useState(1920);
  const [aspectRatio, setAspectRatio] = useState("16:9");
  // 12. Image compressor
  const [compUrl, setCompUrl] = useState("");
  const [compInfo, setCompInfo] = useState("");
  const [compQuality, setCompQuality] = useState(0.75);
  // 13. HIIT
  const [hiitPhase, setHiitPhase] = useState<"work" | "rest">("work");
  const [hiitSec, setHiitSec] = useState(30);
  const [hiitRound, setHiitRound] = useState(1);
  const [hiitRunning, setHiitRunning] = useState(false);
  // 14. Macros
  const [weightKg, setWeightKg] = useState(70);
  const [activity, setActivity] = useState(1.55);
  // 15. Breathe
  const [breathTick, setBreathTick] = useState(0);
  // 16. Sleep
  const [wakeTime, setWakeTime] = useState("07:00");
  // 17. JSON
  const [jsonInput, setJsonInput] = useState('{"app":"G Hub","modules":["studio","games","messenger"]}');
  const [jsonErr, setJsonErr] = useState("");
  // 18. Password
  const [pwLen, setPwLen] = useState(16);
  const [pwVal, setPwVal] = useState("Gh9!xK2#mP7$vQ4@");
  const [pwCopied, setPwCopied] = useState(false);
  // 19. Regex
  const [regexPat, setRegexPat] = useState("\\b[A-Z][a-z]+\\b");
  const [regexFlags, setRegexFlags] = useState("g");
  const [regexText, setRegexText] = useState("G Hub connects Tokyo, London, and Seattle studios.");
  // 20. Word count
  const [textMetric, setTextMetric] = useState("Design is not just what it looks like and feels like. Design is how it works.");

  useEffect(() => {
    localStorage.setItem("ghub_note", noteText);
  }, [noteText]);

  useEffect(() => {
    if (!pomoRunning) return;
    const id = setInterval(() => {
      setPomoSec((s) => {
        if (s <= 1) {
          setPomoRunning(false);
          playSuccessChime();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [pomoRunning]);

  useEffect(() => {
    if (!hiitRunning) return;
    const id = setInterval(() => {
      setHiitSec((s) => {
        if (s <= 1) {
          playSuccessChime();
          if (hiitPhase === "work") {
            setHiitPhase("rest");
            return 15;
          } else {
            setHiitPhase("work");
            setHiitRound((r) => r + 1);
            return 30;
          }
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [hiitRunning, hiitPhase]);

  useEffect(() => {
    if (appId !== "breathe") return;
    const id = setInterval(() => setBreathTick((t) => (t + 1) % 16), 1000);
    return () => clearInterval(id);
  }, [appId]);

  switch (appId) {
    case "notes":
      return (
        <div className="space-y-3">
          <textarea
            rows={12}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            className="w-full bg-[#0B0E14] border border-slate-800 rounded-xl p-4 text-sm text-slate-100 font-mono focus:outline-none focus:border-amber-400"
          />
          <p className="text-xs text-slate-400 tabular-nums">
            Automatically saved locally · {noteText.length} characters
          </p>
        </div>
      );

    case "pomodoro": {
      const mm = String(Math.floor(pomoSec / 60)).padStart(2, "0");
      const ss = String(pomoSec % 60).padStart(2, "0");
      return (
        <div className="text-center py-6 space-y-6">
          <div className="text-6xl font-semibold font-mono tabular-nums text-white">
            {mm}:{ss}
          </div>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => setPomoRunning((r) => !r)}
              className="px-5 py-2.5 text-sm font-semibold bg-amber-400 text-slate-950 rounded-lg"
            >
              {pomoRunning ? "Pause" : "Start Focus"}
            </button>
            <button
              onClick={() => {
                setPomoRunning(false);
                setPomoSec(25 * 60);
              }}
              className="px-4 py-2.5 text-sm bg-slate-800 text-slate-100 rounded-lg"
            >
              25m Focus
            </button>
            <button
              onClick={() => {
                setPomoRunning(false);
                setPomoSec(5 * 60);
              }}
              className="px-4 py-2.5 text-sm bg-slate-800 text-slate-100 rounded-lg"
            >
              5m Break
            </button>
          </div>
        </div>
      );
    }

    case "kanban":
      return (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="Add task..."
              className="flex-1 bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
            />
            <button
              onClick={() => {
                if (!newTask.trim()) return;
                setTasks((t) => [...t, { id: String(Date.now()), text: newTask.trim(), col: "todo" }]);
                setNewTask("");
              }}
              className="px-4 py-2 text-xs font-semibold bg-amber-400 text-slate-950 rounded-lg"
            >
              Add
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(["todo", "doing", "done"] as const).map((col) => (
              <div key={col} className="bg-[#0B0E14] border border-slate-800 rounded-xl p-3 space-y-2">
                <p className="text-xs font-semibold text-slate-300 capitalize">{col}</p>
                {tasks
                  .filter((t) => t.col === col)
                  .map((task) => (
                    <div key={task.id} className="bg-[#121722] border border-slate-800 rounded-lg p-2.5 space-y-2">
                      <p className="text-xs text-slate-100">{task.text}</p>
                      <div className="flex gap-2 text-[11px]">
                        {col !== "todo" && (
                          <button
                            onClick={() =>
                              setTasks((all) =>
                                all.map((x) => (x.id === task.id ? { ...x, col: "todo" } : x))
                              )
                            }
                            className="text-slate-400 hover:text-white"
                          >
                            To Do
                          </button>
                        )}
                        {col !== "doing" && (
                          <button
                            onClick={() =>
                              setTasks((all) =>
                                all.map((x) => (x.id === task.id ? { ...x, col: "doing" } : x))
                              )
                            }
                            className="text-amber-400"
                          >
                            Doing
                          </button>
                        )}
                        {col !== "done" && (
                          <button
                            onClick={() =>
                              setTasks((all) =>
                                all.map((x) => (x.id === task.id ? { ...x, col: "done" } : x))
                              )
                            }
                            className="text-emerald-400"
                          >
                            Done
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            ))}
          </div>
        </div>
      );

    case "habits":
      return (
        <div className="space-y-3">
          {habits.map((h, hi) => (
            <div key={h.name} className="flex flex-wrap items-center justify-between gap-3 bg-[#0B0E14] border border-slate-800 rounded-xl p-3">
              <span className="text-sm font-medium text-white">{h.name}</span>
              <div className="flex items-center gap-1.5">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, di) => (
                  <button
                    key={di}
                    onClick={() =>
                      setHabits((prev) =>
                        prev.map((item, idx) =>
                          idx === hi
                            ? { ...item, days: item.days.map((v, k) => (k === di ? !v : v)) }
                            : item
                        )
                      )
                    }
                    className={`w-8 h-8 rounded-lg text-xs font-semibold ${
                      h.days[di]
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      );

    case "compound": {
      let balance = principal;
      for (let y = 0; y < years; y++) {
        for (let m = 0; m < 12; m++) {
          balance = (balance + monthly) * (1 + rate / 100 / 12);
        }
      }
      const contributed = principal + monthly * 12 * years;
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="text-xs text-slate-400 space-y-1">
              Initial ($)
              <input type="number" value={principal} onChange={(e) => setPrincipal(Number(e.target.value))} className="w-full bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white tabular-nums" />
            </label>
            <label className="text-xs text-slate-400 space-y-1">
              Monthly ($)
              <input type="number" value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className="w-full bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white tabular-nums" />
            </label>
            <label className="text-xs text-slate-400 space-y-1">
              Annual %
              <input type="number" step="0.5" value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-full bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white tabular-nums" />
            </label>
            <label className="text-xs text-slate-400 space-y-1">
              Years
              <input type="number" value={years} onChange={(e) => setYears(Math.max(1, Number(e.target.value)))} className="w-full bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white tabular-nums" />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Projected Balance</p>
              <p className="text-2xl font-semibold text-amber-400 tabular-nums mt-1">${Math.round(balance).toLocaleString()}</p>
            </div>
            <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Total Contributed</p>
              <p className="text-2xl font-semibold text-white tabular-nums mt-1">${Math.round(contributed).toLocaleString()}</p>
            </div>
            <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Interest Earned</p>
              <p className="text-2xl font-semibold text-emerald-400 tabular-nums mt-1">${Math.round(balance - contributed).toLocaleString()}</p>
            </div>
          </div>
        </div>
      );
    }

    case "tip": {
      const tipAmt = bill * (tipPct / 100);
      const total = bill + tipAmt;
      const perPerson = total / Math.max(1, people);
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="text-xs text-slate-400 space-y-1">
              Bill Total ($)
              <input type="number" value={bill} onChange={(e) => setBill(Number(e.target.value))} className="w-full bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white tabular-nums" />
            </label>
            <label className="text-xs text-slate-400 space-y-1">
              Tip (%)
              <input type="number" value={tipPct} onChange={(e) => setTipPct(Number(e.target.value))} className="w-full bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white tabular-nums" />
            </label>
            <label className="text-xs text-slate-400 space-y-1">
              People
              <input type="number" min={1} value={people} onChange={(e) => setPeople(Math.max(1, Number(e.target.value)))} className="w-full bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white tabular-nums" />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Per Person</p>
              <p className="text-2xl font-semibold text-amber-400 tabular-nums">${perPerson.toFixed(2)}</p>
            </div>
            <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Tip Amount</p>
              <p className="text-2xl font-semibold text-white tabular-nums">${tipAmt.toFixed(2)}</p>
            </div>
            <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Total Bill</p>
              <p className="text-2xl font-semibold text-white tabular-nums">${total.toFixed(2)}</p>
            </div>
          </div>
        </div>
      );
    }

    case "units": {
      const converted =
        unitKind === "c-f"
          ? `${((unitVal * 9) / 5 + 32).toFixed(2)} °F`
          : unitKind === "km-mi"
          ? `${(unitVal * 0.621371).toFixed(3)} mi`
          : unitKind === "kg-lb"
          ? `${(unitVal * 2.20462).toFixed(3)} lb`
          : `${(unitVal / 1024).toFixed(4)} GB`;
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input type="number" value={unitVal} onChange={(e) => setUnitVal(Number(e.target.value))} className="bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white tabular-nums" />
            <select value={unitKind} onChange={(e) => setUnitKind(e.target.value as typeof unitKind)} className="bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white">
              <option value="km-mi">Kilometers → Miles</option>
              <option value="c-f">Celsius → Fahrenheit</option>
              <option value="kg-lb">Kilograms → Pounds</option>
              <option value="mb-gb">Megabytes → Gigabytes</option>
            </select>
          </div>
          <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-6">
            <p className="text-xs text-slate-400">Result</p>
            <p className="text-3xl font-semibold text-amber-400 tabular-nums mt-1">{converted}</p>
          </div>
        </div>
      );
    }

    case "budget": {
      const spent = expenses.reduce((s, e) => s + e.amount, 0);
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
            <label className="text-xs text-slate-400">
              Monthly Income ($)
              <input type="number" value={income} onChange={(e) => setIncome(Number(e.target.value))} className="ml-2 bg-[#121722] border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-white tabular-nums w-32" />
            </label>
            <div className="text-right">
              <p className="text-xs text-slate-400">Remaining</p>
              <p className={`text-xl font-semibold tabular-nums ${income - spent >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                ${(income - spent).toLocaleString()}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <input value={expLabel} onChange={(e) => setExpLabel(e.target.value)} placeholder="Expense label" className="flex-1 bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
            <input type="number" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} placeholder="$" className="w-28 bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white tabular-nums" />
            <button
              onClick={() => {
                if (!expLabel.trim() || !expAmt) return;
                setExpenses((prev) => [...prev, { label: expLabel.trim(), amount: Number(expAmt) }]);
                setExpLabel("");
                setExpAmt("");
              }}
              className="px-4 py-2 text-xs font-semibold bg-amber-400 text-slate-950 rounded-lg"
            >
              Add
            </button>
          </div>
          <div className="space-y-1.5">
            {expenses.map((ex, i) => (
              <div key={i} className="flex justify-between items-center px-3 py-2 bg-[#0B0E14] border border-slate-800 rounded-lg text-xs">
                <span className="text-slate-200">{ex.label}</span>
                <span className="font-mono tabular-nums text-slate-300">${ex.amount.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "contrast": {
      const l1 = relativeLuminance(hexToRgb(fgColor));
      const l2 = relativeLuminance(hexToRgb(bgColor));
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4">
            <label className="text-xs text-slate-400 flex items-center gap-2">
              Text Color
              <input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="h-9 w-12 bg-transparent border-0" />
              <span className="font-mono text-slate-200">{fgColor}</span>
            </label>
            <label className="text-xs text-slate-400 flex items-center gap-2">
              Background
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-9 w-12 bg-transparent border-0" />
              <span className="font-mono text-slate-200">{bgColor}</span>
            </label>
          </div>
          <div style={{ backgroundColor: bgColor, color: fgColor }} className="rounded-xl p-6 border border-slate-800">
            <p className="text-xl font-semibold">Readable Studio Specimen</p>
            <p className="text-sm mt-1">Contrast Ratio: {ratio.toFixed(2)}:1 · {ratio >= 7 ? "WCAG AAA Pass" : ratio >= 4.5 ? "WCAG AA Pass" : "Low Contrast"}</p>
          </div>
        </div>
      );
    }

    case "palette": {
      const swatches = [0, 28, 180, 210, 330].map((offset) => {
        const h = (baseHue + offset) % 360;
        return `hsl(${h}, 72%, ${offset === 0 ? 55 : offset === 180 ? 45 : 64}%)`;
      });
      return (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <input type="range" min={0} max={359} value={baseHue} onChange={(e) => setBaseHue(Number(e.target.value))} className="flex-1 accent-amber-400" />
            <button onClick={() => setBaseHue(Math.floor(Math.random() * 360))} className="px-3 py-1.5 text-xs bg-slate-800 text-white rounded-lg inline-flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />
              Randomize
            </button>
          </div>
          <div className="grid grid-cols-5 gap-3">
            {swatches.map((color, idx) => (
              <div key={idx} className="space-y-2">
                <div style={{ backgroundColor: color }} className="h-28 rounded-xl border border-slate-800" />
                <p className="text-[11px] font-mono text-slate-300 truncate">{color}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "aspect": {
      const [rw, rh] = aspectRatio.split(":").map(Number);
      const calcH = Math.round((aspectW / rw) * rh);
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <label className="text-xs text-slate-400 space-y-1 block">
              Width (px)
              <input type="number" value={aspectW} onChange={(e) => setAspectW(Math.max(16, Number(e.target.value)))} className="block bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white tabular-nums" />
            </label>
            <label className="text-xs text-slate-400 space-y-1 block">
              Ratio
              <select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} className="block bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white">
                <option value="16:9">16:9 Cinema</option>
                <option value="4:3">4:3 Editorial</option>
                <option value="9:16">9:16 Vertical</option>
                <option value="1:1">1:1 Square</option>
                <option value="21:9">21:9 Ultrawide</option>
              </select>
            </label>
          </div>
          <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-5">
            <p className="text-xs text-slate-400">Calculated Frame</p>
            <p className="text-3xl font-mono font-semibold text-amber-400 tabular-nums mt-1">
              {aspectW} × {calcH} px
            </p>
          </div>
        </div>
      );
    }

    case "compressor":
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const img = new Image();
                img.onload = () => {
                  const canvas = document.createElement("canvas");
                  const scale = Math.min(1, 1280 / img.width);
                  canvas.width = Math.round(img.width * scale);
                  canvas.height = Math.round(img.height * scale);
                  canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
                  const out = canvas.toDataURL("image/jpeg", compQuality);
                  setCompUrl(out);
                  setCompInfo(`Resized to ${canvas.width}×${canvas.height} · Quality ${Math.round(compQuality * 100)}%`);
                };
                img.src = URL.createObjectURL(file);
              }}
              className="text-xs text-slate-300"
            />
            <label className="text-xs text-slate-400 flex items-center gap-2">
              Quality {Math.round(compQuality * 100)}%
              <input type="range" min={0.2} max={0.95} step={0.05} value={compQuality} onChange={(e) => setCompQuality(parseFloat(e.target.value))} className="accent-amber-400" />
            </label>
          </div>
          {compUrl ? (
            <div className="space-y-3">
              <img src={compUrl} alt="Compressed output" className="max-h-56 rounded-xl border border-slate-800" />
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{compInfo}</span>
                <a href={compUrl} download="ghub-compressed.jpg" className="px-3.5 py-1.5 text-xs font-semibold bg-amber-400 text-slate-950 rounded-lg inline-flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5" />
                  Download JPEG
                </a>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Select any image to resize and compress locally.</p>
          )}
        </div>
      );

    case "hiit":
      return (
        <div className="text-center py-6 space-y-5">
          <p className="text-sm font-medium text-amber-400">
            Round {hiitRound} · {hiitPhase === "work" ? "Active Work" : "Recovery Rest"}
          </p>
          <p className="text-6xl font-mono font-semibold text-white tabular-nums">{hiitSec}s</p>
          <div className="flex justify-center gap-3">
            <button onClick={() => setHiitRunning((r) => !r)} className="px-5 py-2.5 text-sm font-semibold bg-amber-400 text-slate-950 rounded-lg">
              {hiitRunning ? "Pause" : "Start Workout"}
            </button>
            <button
              onClick={() => {
                setHiitRunning(false);
                setHiitPhase("work");
                setHiitSec(30);
                setHiitRound(1);
              }}
              className="px-4 py-2.5 text-sm bg-slate-800 text-white rounded-lg"
            >
              Reset
            </button>
          </div>
        </div>
      );

    case "macros": {
      const cals = Math.round(weightKg * 24 * activity);
      const waterL = (weightKg * 0.035).toFixed(1);
      const protein = Math.round(weightKg * 1.8);
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4">
            <label className="text-xs text-slate-400 space-y-1">
              Body Weight (kg)
              <input type="number" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} className="block bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white tabular-nums" />
            </label>
            <label className="text-xs text-slate-400 space-y-1">
              Activity Level
              <select value={activity} onChange={(e) => setActivity(Number(e.target.value))} className="block bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white">
                <option value={1.3}>Light Desk</option>
                <option value={1.55}>Moderate Active</option>
                <option value={1.8}>Athletic Training</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Daily Calories</p>
              <p className="text-2xl font-semibold text-white tabular-nums">{cals} kcal</p>
            </div>
            <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Protein Target</p>
              <p className="text-2xl font-semibold text-amber-400 tabular-nums">{protein} g</p>
            </div>
            <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Daily Water</p>
              <p className="text-2xl font-semibold text-sky-400 tabular-nums">{waterL} L</p>
            </div>
          </div>
        </div>
      );
    }

    case "breathe": {
      const phase = breathTick < 4 ? "Inhale" : breathTick < 8 ? "Hold" : breathTick < 12 ? "Exhale" : "Hold";
      const count = (breathTick % 4) + 1;
      const scale = breathTick < 4 ? 1.25 : breathTick < 8 ? 1.25 : breathTick < 12 ? 0.9 : 0.9;
      return (
        <div className="flex flex-col items-center justify-center py-8 space-y-6">
          <div
            style={{ transform: `scale(${scale})` }}
            className="w-36 h-36 rounded-full bg-amber-400/20 border border-amber-400 flex flex-col items-center justify-center transition-transform duration-700"
          >
            <span className="text-lg font-semibold text-white">{phase}</span>
            <span className="text-2xl font-mono text-amber-300 tabular-nums">{count}</span>
          </div>
          <p className="text-xs text-slate-400">4-4-4-4 Box Breathing Cadence</p>
        </div>
      );
    }

    case "sleep": {
      const [hh, mm] = wakeTime.split(":").map(Number);
      const wakeMins = (hh || 7) * 60 + (mm || 0);
      const windows = [6, 5, 4].map((cycles) => {
        const bed = (wakeMins - cycles * 90 - 15 + 1440) % 1440;
        const bh = String(Math.floor(bed / 60)).padStart(2, "0");
        const bm = String(bed % 60).padStart(2, "0");
        return { cycles, time: `${bh}:${bm}`, hours: ((cycles * 90) / 60).toFixed(1) };
      });
      return (
        <div className="space-y-4">
          <label className="text-xs text-slate-400 block space-y-1">
            Target Wake Time
            <input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} className="block bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white" />
          </label>
          <div className="grid grid-cols-3 gap-3">
            {windows.map((w) => (
              <div key={w.cycles} className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
                <p className="text-xs text-slate-400">{w.cycles} Cycles ({w.hours}h)</p>
                <p className="text-2xl font-mono font-semibold text-amber-400 tabular-nums mt-1">{w.time}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "json":
      return (
        <div className="space-y-3">
          <div className="flex gap-2">
            <button
              onClick={() => {
                try {
                  setJsonInput(JSON.stringify(JSON.parse(jsonInput), null, 2));
                  setJsonErr("");
                } catch (e) {
                  setJsonErr(e instanceof Error ? e.message : "Invalid JSON");
                }
              }}
              className="px-3.5 py-1.5 text-xs font-semibold bg-amber-400 text-slate-950 rounded-lg"
            >
              Format Pretty
            </button>
            <button
              onClick={() => {
                try {
                  setJsonInput(JSON.stringify(JSON.parse(jsonInput)));
                  setJsonErr("");
                } catch (e) {
                  setJsonErr(e instanceof Error ? e.message : "Invalid JSON");
                }
              }}
              className="px-3.5 py-1.5 text-xs bg-slate-800 text-white rounded-lg"
            >
              Minify
            </button>
          </div>
          <textarea rows={10} value={jsonInput} onChange={(e) => setJsonInput(e.target.value)} className="w-full bg-[#0B0E14] border border-slate-800 rounded-xl p-3 font-mono text-xs text-slate-100" />
          {jsonErr ? <p className="text-xs text-rose-400">{jsonErr}</p> : <p className="text-xs text-emerald-400">Valid JSON structure</p>}
        </div>
      );

    case "password": {
      const gen = () => {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_";
        const arr = new Uint32Array(pwLen);
        crypto.getRandomValues(arr);
        setPwVal(Array.from(arr, (n) => chars[n % chars.length]).join(""));
        setPwCopied(false);
      };
      return (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">Length: {pwLen}</span>
            <input type="range" min={10} max={32} value={pwLen} onChange={(e) => setPwLen(Number(e.target.value))} className="flex-1 accent-amber-400" />
            <button onClick={gen} className="px-3.5 py-1.5 text-xs font-semibold bg-amber-400 text-slate-950 rounded-lg">Generate</button>
          </div>
          <div className="flex items-center justify-between bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
            <span className="font-mono text-sm text-white break-all">{pwVal}</span>
            <button
              onClick={() => {
                navigator.clipboard.writeText(pwVal);
                setPwCopied(true);
              }}
              className="px-3 py-1.5 text-xs bg-slate-800 text-slate-200 rounded-lg inline-flex items-center gap-1 shrink-0"
            >
              {pwCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {pwCopied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      );
    }

    case "regex": {
      let matches: string[] = [];
      let err = "";
      try {
        const re = new RegExp(regexPat, regexFlags);
        matches = regexText.match(re) ?? [];
      } catch (e) {
        err = e instanceof Error ? e.message : "Invalid pattern";
      }
      return (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input value={regexPat} onChange={(e) => setRegexPat(e.target.value)} placeholder="Regex pattern" className="flex-1 bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 font-mono text-xs text-white" />
            <input value={regexFlags} onChange={(e) => setRegexFlags(e.target.value)} placeholder="Flags" className="w-20 bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 font-mono text-xs text-white" />
          </div>
          <textarea rows={4} value={regexText} onChange={(e) => setRegexText(e.target.value)} className="w-full bg-[#0B0E14] border border-slate-800 rounded-xl p-3 text-sm text-slate-100" />
          {err ? (
            <p className="text-xs text-rose-400">{err}</p>
          ) : (
            <p className="text-xs text-slate-300">
              {matches.length} matches: <span className="font-mono text-amber-400">{matches.join(", ") || "None"}</span>
            </p>
          )}
        </div>
      );
    }

    case "wordcount": {
      const words = textMetric.trim() ? textMetric.trim().split(/\s+/).length : 0;
      return (
        <div className="space-y-3">
          <textarea rows={6} value={textMetric} onChange={(e) => setTextMetric(e.target.value)} className="w-full bg-[#0B0E14] border border-slate-800 rounded-xl p-3 text-sm text-slate-100" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-400 tabular-nums">
              {words} words · {textMetric.length} chars · ~{Math.max(1, Math.ceil(words / 200))} min read
            </p>
            <div className="flex gap-2">
              <button onClick={() => setTextMetric((t) => t.toUpperCase())} className="px-2.5 py-1 text-xs bg-slate-800 text-slate-200 rounded">UPPER</button>
              <button onClick={() => setTextMetric((t) => t.toLowerCase())} className="px-2.5 py-1 text-xs bg-slate-800 text-slate-200 rounded">lower</button>
            </div>
          </div>
        </div>
      );
    }

    default:
      return null;
  }
}

export { Activity, Calculator, Code2, FileText, HeartPulse, Palette, Timer };

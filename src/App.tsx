import { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, User } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { AppBuilder } from "./components/AppBuilder";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { GamesArcade } from "./components/GamesArcade";
import { HelpfulApps } from "./components/HelpfulApps";
import { MediaStudio } from "./components/MediaStudio";
import { HubSection, OverviewHub, SavedCreation } from "./components/OverviewHub";
import { PrivateMessenger } from "./components/PrivateMessenger";
import { auth, db, googleProvider, handleFirestoreError, OperationType } from "./lib/firebase";

export function App() {
  const [section, setSection] = useState<HubSection>("overview");
  const [studioSubTab, setStudioSubTab] = useState<string>("photo");
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [creations, setCreations] = useState<SavedCreation[]>([]);
  const [authNotice, setAuthNotice] = useState("");
  const [loadedApp, setLoadedApp] = useState<{
    title: string;
    description: string;
    category: string;
    htmlCode: string;
  } | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      try {
        const local = JSON.parse(localStorage.getItem("ghub_local_creations") || "[]");
        setCreations(local);
      } catch {
        setCreations([]);
      }
      return;
    }

    const q = query(
      collection(db, "creations"),
      where("ownerId", "==", user.uid),
      orderBy("createdAt", "desc"),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setCreations(
          snap.docs.map((d) => ({
            id: d.id,
            kind: d.data().kind,
            title: d.data().title,
            summary: d.data().summary,
            payload: d.data().payload,
            createdAtLabel: "Saved in Cloud",
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "creations")
    );
    return unsub;
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthNotice("");
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthNotice(err instanceof Error ? err.message : "Sign-in cancelled or failed.");
    }
  };

  const handleSaveCreation = async (
    kind: "photo" | "video" | "app",
    title: string,
    summary: string,
    payload: string
  ) => {
    const cleanTitle = title.trim().slice(0, 100) || "Untitled Creation";
    const cleanSummary = summary.trim().slice(0, 300) || "Created in G Hub";
    const cleanPayload = payload.slice(0, 79000);

    if (user) {
      try {
        await addDoc(collection(db, "creations"), {
          ownerId: user.uid,
          kind,
          title: cleanTitle,
          summary: cleanSummary,
          payload: cleanPayload,
          createdAt: serverTimestamp(),
        });
        setAuthNotice(`Saved "${cleanTitle}" to your cloud library.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, "creations");
      }
    } else {
      const next: SavedCreation[] = [
        {
          id: String(Date.now()),
          kind,
          title: cleanTitle,
          summary: cleanSummary,
          payload: cleanPayload,
          createdAtLabel: "Saved Locally",
        },
        ...creations,
      ].slice(0, 20);
      setCreations(next);
      localStorage.setItem("ghub_local_creations", JSON.stringify(next));
      setAuthNotice(`Saved "${cleanTitle}" locally.`);
    }
  };

  const handleDeleteCreation = async (id: string) => {
    if (user) {
      try {
        await deleteDoc(doc(db, "creations", id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `creations/${id}`);
      }
    } else {
      const next = creations.filter((c) => c.id !== id);
      setCreations(next);
      localStorage.setItem("ghub_local_creations", JSON.stringify(next));
    }
  };

  const handleOpenCreation = (item: SavedCreation) => {
    if (item.kind === "app") {
      setLoadedApp({
        title: item.title,
        description: item.summary,
        category: "Saved App",
        htmlCode: item.payload,
      });
      setSection("builder");
    } else if (item.kind === "video") {
      setStudioSubTab("ai-video");
      setSection("studio");
    } else {
      setStudioSubTab("photo");
      setSection("studio");
    }
  };

  const navigate = (target: HubSection, subTab?: string) => {
    if (subTab) setStudioSubTab(subTab);
    setSection(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col">
        {/* Strict 3-Zone Top Bar Contract */}
        <header className="sticky top-0 z-30 bg-[#0B0E14]/95 backdrop-blur border-b border-slate-800/80">
          <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
            <button
              onClick={() => navigate("overview")}
              className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-amber-300 transition-colors"
            >
              G Hub
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
              <button
                onClick={() => navigate("studio")}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                  section === "studio" ? "text-amber-400 underline underline-offset-8" : ""
                }`}
              >
                Studio
              </button>
              <button
                onClick={() => navigate("builder")}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                  section === "builder" ? "text-amber-400 underline underline-offset-8" : ""
                }`}
              >
                App Builder
              </button>
              <button
                onClick={() => navigate("messenger")}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                  section === "messenger" ? "text-amber-400 underline underline-offset-8" : ""
                }`}
              >
                Messenger
              </button>
              <button
                onClick={() => navigate("games")}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                  section === "games" ? "text-amber-400 underline underline-offset-8" : ""
                }`}
              >
                100 Games
              </button>
              <button
                onClick={() => navigate("apps")}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                  section === "apps" ? "text-amber-400 underline underline-offset-8" : ""
                }`}
              >
                Apps
              </button>
            </nav>

            <div className="shrink-0">
              {user ? (
                <button
                  onClick={() => signOut(auth)}
                  className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg whitespace-nowrap shrink-0"
                >
                  {user.displayName?.split(" ")[0] || "Account"} · Sign Out
                </button>
              ) : (
                <button
                  onClick={handleSignIn}
                  className="px-4 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>

          {/* Mobile compact nav row */}
          <nav className="md:hidden flex items-center gap-4 px-6 pb-2.5 overflow-x-auto text-xs font-medium text-slate-300">
            <button onClick={() => navigate("studio")} className={`whitespace-nowrap shrink-0 ${section === "studio" ? "text-amber-400" : ""}`}>Studio</button>
            <button onClick={() => navigate("builder")} className={`whitespace-nowrap shrink-0 ${section === "builder" ? "text-amber-400" : ""}`}>App Builder</button>
            <button onClick={() => navigate("messenger")} className={`whitespace-nowrap shrink-0 ${section === "messenger" ? "text-amber-400" : ""}`}>Messenger</button>
            <button onClick={() => navigate("games")} className={`whitespace-nowrap shrink-0 ${section === "games" ? "text-amber-400" : ""}`}>100 Games</button>
            <button onClick={() => navigate("apps")} className={`whitespace-nowrap shrink-0 ${section === "apps" ? "text-amber-400" : ""}`}>Apps</button>
          </nav>
        </header>

        {authNotice && (
          <div className="max-w-7xl mx-auto w-full px-6 pt-4">
            <div className="bg-[#121722] border border-slate-800 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs text-slate-200">
              <span>{authNotice}</span>
              <button onClick={() => setAuthNotice("")} className="text-slate-400 hover:text-white">
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8">
          {section === "overview" && (
            <OverviewHub
              onNavigate={navigate}
              creations={creations}
              onDeleteCreation={handleDeleteCreation}
              onOpenCreation={handleOpenCreation}
            />
          )}
          {section === "studio" && (
            <MediaStudio initialTab={studioSubTab} onSaveCreation={handleSaveCreation} />
          )}
          {section === "builder" && (
            <AppBuilder initialApp={loadedApp} onSaveCreation={handleSaveCreation} />
          )}
          {section === "messenger" && (
            <PrivateMessenger user={user} authReady={authReady} onSignIn={handleSignIn} />
          )}
          {section === "games" && <GamesArcade />}
          {section === "apps" && <HelpfulApps />}
        </main>

        <footer className="border-t border-slate-800/80 py-6">
          <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <span>G Hub</span>
            <div className="flex items-center gap-5">
              <button onClick={() => navigate("studio")} className="hover:text-slate-300">Studio</button>
              <button onClick={() => navigate("builder")} className="hover:text-slate-300">App Builder</button>
              <button onClick={() => navigate("messenger")} className="hover:text-slate-300">Messenger</button>
              <button onClick={() => navigate("games")} className="hover:text-slate-300">100 Games</button>
              <button onClick={() => navigate("apps")} className="hover:text-slate-300">Helpful Apps</button>
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;

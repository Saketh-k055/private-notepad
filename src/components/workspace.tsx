"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import CodeEditor from "@/components/code-editor";
import {
  DEFAULT_SNAPSHOT,
  type BoardStyle,
  type EditorLanguage,
  type WorkspaceSnapshot
} from "@/lib/workspace-storage";

type Props = { username: string };
type SaveStatus = "loading" | "saved" | "saving" | "unsaved" | "error";

type WorkspaceResponse = {
  snapshot: WorkspaceSnapshot;
  updatedAt: string | null;
  error?: string;
};

const LANGUAGE_OPTIONS: { value: EditorLanguage; label: string }[] = [
  { value: "text", label: "Plain text" },
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "html", label: "HTML" },
  { value: "css", label: "CSS" },
  { value: "json", label: "JSON" },
  { value: "python", label: "Python" },
  { value: "sql", label: "SQL" },
  { value: "markdown", label: "Markdown" },
  { value: "java", label: "Java" },
  { value: "c", label: "C" },
  { value: "cpp", label: "C++" }
];

const EXTENSIONS: Record<EditorLanguage, string> = {
  text: "txt", javascript: "js", typescript: "ts", html: "html", css: "css", json: "json",
  python: "py", sql: "sql", markdown: "md", java: "java", c: "c", cpp: "cpp"
};

const BOARD_OPTIONS: { value: BoardStyle; label: string }[] = [
  { value: "blackboard", label: "Blackboard" },
  { value: "whiteboard", label: "Whiteboard" }
];

export default function Workspace({ username }: Props) {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>(DEFAULT_SNAPSHOT);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("loading");
  const [notice, setNotice] = useState("");
  const [formatting, setFormatting] = useState(false);
  const editorAreaRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const saveSequenceRef = useRef(0);
  const skipInitialSaveRef = useRef(true);

  useEffect(() => {
    let active = true;

    async function loadFromDatabase() {
      try {
        const response = await fetch("/api/workspace", { cache: "no-store" });
        if (response.status === 401) {
          window.location.assign("/login");
          return;
        }

        const result = await response.json() as WorkspaceResponse;
        if (!response.ok) throw new Error(result.error || "Unable to load the saved document.");
        if (!active) return;

        skipInitialSaveRef.current = true;
        setSnapshot(result.snapshot);
        setLoadError(false);
        setLoaded(true);
        setStatus("saved");
      } catch (error) {
        if (!active) return;
        setLoadError(true);
        setLoaded(true);
        setStatus("error");
        setNotice(error instanceof Error ? error.message : "Could not connect to PostgreSQL.");
      }
    }

    void loadFromDatabase();
    return () => { active = false; };
  }, []);

  const persistSnapshot = useCallback((value: WorkspaceSnapshot): Promise<void> => {
    const sequence = ++saveSequenceRef.current;
    const operation = saveQueueRef.current.then(async () => {
      if (sequence === saveSequenceRef.current) setStatus("saving");

      const response = await fetch("/api/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
        cache: "no-store"
      });

      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to save to PostgreSQL.");

      if (sequence === saveSequenceRef.current) setStatus("saved");
    });

    saveQueueRef.current = operation.catch((error: unknown) => {
      if (sequence === saveSequenceRef.current) setStatus("error");
      throw error;
    }).catch(() => undefined);

    return operation;
  }, []);

  useEffect(() => {
    if (!loaded || loadError) return;
    if (skipInitialSaveRef.current) {
      skipInitialSaveRef.current = false;
      return;
    }

    const valueToSave = snapshot;
    const timeout = window.setTimeout(() => {
      void persistSnapshot(valueToSave).catch((error: unknown) => {
        setNotice(error instanceof Error ? error.message : "Unable to save to PostgreSQL.");
      });
    }, 650);

    return () => window.clearTimeout(timeout);
  }, [snapshot, loaded, loadError, persistSnapshot]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const update = useCallback(<K extends keyof WorkspaceSnapshot>(key: K, value: WorkspaceSnapshot[K]) => {
    setSnapshot((current) => ({ ...current, [key]: value }));
    setStatus(loadError ? "error" : "unsaved");
  }, [loadError]);

  const saveNow = useCallback(async () => {
    if (!loaded || loadError) {
      setNotice("PostgreSQL is not connected. Check DATABASE_URL and reload the workspace.");
      return;
    }

    try {
      await persistSnapshot(snapshot);
      setNotice("Saved to PostgreSQL");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to save to PostgreSQL.");
    }
  }, [loaded, loadError, persistSnapshot, snapshot]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveNow();
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [saveNow]);

  const statusLabel = useMemo(() => ({
    loading: "Loading from PostgreSQL…",
    saved: "Saved to PostgreSQL",
    saving: "Saving to PostgreSQL…",
    unsaved: "Unsaved changes",
    error: "Database save failed"
  }[status]), [status]);

  async function copyContent() {
    try {
      await navigator.clipboard.writeText(snapshot.content);
      setNotice("Copied to clipboard");
    } catch {
      setNotice("Clipboard access was blocked by your browser");
    }
  }

  function downloadContent() {
    const blob = new Blob([snapshot.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `untitled.${EXTENSIONS[snapshot.language]}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("File downloaded");
  }

  function clearEditor() {
    if (!snapshot.content || window.confirm("Clear all text in your saved document?")) {
      update("content", "");
      setNotice("Document cleared");
    }
  }

  async function formatContent() {
    if (!snapshot.content.trim()) {
      setNotice("There is nothing to format");
      return;
    }

    const parserByLanguage: Partial<Record<EditorLanguage, string>> = {
      html: "html",
      css: "css",
      javascript: "babel",
      typescript: "typescript",
      json: "json",
      markdown: "markdown"
    };
    const parser = parserByLanguage[snapshot.language];
    if (!parser) {
      setNotice("Prettier supports HTML, CSS, JavaScript, TypeScript, JSON, and Markdown here.");
      return;
    }

    setFormatting(true);
    try {
      const [prettier, htmlPlugin, babelPlugin, tsPlugin, postcssPlugin, markdownPlugin, estreePlugin] = await Promise.all([
        import("prettier/standalone"),
        import("prettier/plugins/html"),
        import("prettier/plugins/babel"),
        import("prettier/plugins/typescript"),
        import("prettier/plugins/postcss"),
        import("prettier/plugins/markdown"),
        import("prettier/plugins/estree")
      ]);

      const formatted = await prettier.format(snapshot.content, {
        parser,
        plugins: [htmlPlugin, babelPlugin, tsPlugin, postcssPlugin, markdownPlugin, estreePlugin],
        semi: true,
        singleQuote: true,
        tabWidth: 2
      });
      update("content", formatted);
      setNotice("Formatted with Prettier");
    } catch (error) {
      setNotice(error instanceof Error ? `Prettier: ${error.message.slice(0, 110)}` : "Unable to format this content");
    } finally {
      setFormatting(false);
    }
  }

  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("Logout request failed");
      window.location.assign("/login");
    } catch {
      setNotice("Unable to log out. Please try again.");
    }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      update("content", text);
      const extension = file.name.split(".").pop()?.toLowerCase();
      const inferred: Record<string, EditorLanguage> = {
        txt: "text", js: "javascript", jsx: "javascript", ts: "typescript", tsx: "typescript", html: "html", htm: "html",
        css: "css", json: "json", py: "python", sql: "sql", md: "markdown", java: "java", c: "c", cpp: "cpp", h: "c", hpp: "cpp"
      };
      if (extension && inferred[extension]) update("language", inferred[extension]);
      setNotice(`Opened ${file.name}`);
    } catch {
      setNotice("Unable to read this file");
    } finally {
      event.target.value = "";
    }
  }

  function toggleFullscreen() {
    const element = editorAreaRef.current;
    if (!element) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => setNotice("Could not exit fullscreen mode"));
    } else {
      void element.requestFullscreen().catch(() => setNotice("Fullscreen is not available in this browser"));
    }
  }

  return (
    <main className={`app-shell ${snapshot.boardStyle}`}>
      <header className="topbar">
        <div className="topbar-brand">
          <span className="brand-mark small" aria-hidden="true">q</span>
          <span className="brand-name">quietpad</span>
          <span className="brand-divider" />
          <span className="workspace-label">workspace</span>
        </div>

        <div className="topbar-center">
          <label className="sr-only" htmlFor="language-select">Editor language</label>
          <select id="language-select" value={snapshot.language} onChange={(event) => update("language", event.target.value as EditorLanguage)}>
            {LANGUAGE_OPTIONS.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
          </select>
          <label className="sr-only" htmlFor="board-style-select">Board appearance</label>
          <select id="board-style-select" value={snapshot.boardStyle} onChange={(event) => update("boardStyle", event.target.value as BoardStyle)}>
            {BOARD_OPTIONS.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
          </select>
        </div>

        <div className="topbar-actions">
          <span className="database-chip" title="Your document is saved in PostgreSQL"><span className="database-chip-dot" />PostgreSQL</span>
          <span className="topbar-divider" />
          <div className="user-chip" title={`Signed in as ${username}`}><span className="user-avatar">{username.slice(0, 1).toUpperCase()}</span><span className="user-name">{username}</span></div>
          <button className="logout-button" onClick={logout}><span aria-hidden="true">↗</span><span className="button-label">Log out</span></button>
        </div>
      </header>

      <section className="workarea">
        <div className="editor-column" ref={editorAreaRef}>
          <div className="editor-toolbar">
            <div className="document-title"><span className="document-icon">▤</span><span>untitled.{EXTENSIONS[snapshot.language]}</span><span className="document-unsaved">{status === "unsaved" || status === "saving" ? "●" : ""}</span></div>
            <div className="editor-tools">
              <button className="tool-button format-button" onClick={() => void formatContent()} disabled={formatting || !loaded} title="Format with Prettier"><span aria-hidden="true">✧</span><span className="tool-label">{formatting ? "Formatting…" : "Prettier"}</span></button>
              <span className="tool-divider" />
              <button className="tool-button compact" onClick={() => update("fontSize", Math.max(11, snapshot.fontSize - 1))} title="Decrease font size">A−</button>
              <span className="font-size-value">{snapshot.fontSize}px</span>
              <button className="tool-button compact" onClick={() => update("fontSize", Math.min(24, snapshot.fontSize + 1))} title="Increase font size">A+</button>
              <span className="tool-divider" />
              <button className={`tool-button ${snapshot.wordWrap ? "selected" : ""}`} onClick={() => update("wordWrap", !snapshot.wordWrap)} title="Toggle word wrap"><span aria-hidden="true">↩</span><span className="tool-label">Wrap</span></button>
              <button className="tool-button" onClick={toggleFullscreen} title="Toggle editor fullscreen"><span aria-hidden="true">⛶</span><span className="tool-label">Focus</span></button>
            </div>
          </div>

          <div className="editor-canvas">
            <CodeEditor
              value={snapshot.content}
              language={snapshot.language}
              boardStyle={snapshot.boardStyle}
              fontSize={snapshot.fontSize}
              wordWrap={snapshot.wordWrap}
              onChange={(value) => update("content", value)}
            />
            {!snapshot.content && loaded ? <div className="editor-empty-hint" aria-hidden="true"><span>Start writing here</span><span className="hint-caption">Your private board is blank by design.</span></div> : null}
          </div>

          <div className="editor-footer">
            <div className="save-indicator"><span className={`save-dot ${status}`} />{statusLabel}<span className="footer-separator">·</span><span>Stored in your database</span></div>
            <div className="editor-footer-actions">
              <button onClick={() => fileInputRef.current?.click()} title="Open a local text or code file">Open file</button>
              <input ref={fileInputRef} className="sr-only" type="file" accept=".txt,.js,.jsx,.ts,.tsx,.html,.htm,.css,.json,.py,.sql,.md,.java,.c,.cpp,.h,.hpp,text/plain,text/html,text/css,application/json" onChange={importFile} />
              <button onClick={() => void copyContent()} title="Copy editor content">Copy</button>
              <button onClick={downloadContent} title="Download editor content">Download</button>
              <button onClick={clearEditor} title="Clear editor">Clear</button>
              <button className="save-button" onClick={() => void saveNow()} disabled={!loaded || loadError} title="Save now (Ctrl/⌘ + S)">Save <kbd>⌘S</kbd></button>
            </div>
          </div>
        </div>
      </section>

      <div className="toast-region" aria-live="polite">{notice ? <div className="toast-message">{notice}</div> : null}</div>
    </main>
  );
}

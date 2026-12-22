"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { json } from "@codemirror/lang-json";
import { python } from "@codemirror/lang-python";
import { sql } from "@codemirror/lang-sql";
import { markdown } from "@codemirror/lang-markdown";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";
import { EditorView } from "@codemirror/view";
import { StreamLanguage } from "@codemirror/language";
import { c as cMode } from "@codemirror/legacy-modes/mode/clike";
import type { Extension } from "@codemirror/state";
import type { BoardStyle, EditorLanguage } from "@/lib/workspace-storage";

const CodeMirror = dynamic(() => import("@uiw/react-codemirror"), {
  ssr: false,
  loading: () => <div className="editor-loading">Preparing editor…</div>
});

type Props = {
  value: string;
  language: EditorLanguage;
  boardStyle: BoardStyle;
  fontSize: number;
  wordWrap: boolean;
  onChange: (value: string) => void;
};

function getLanguageExtension(language: EditorLanguage): Extension[] {
  switch (language) {
    case "javascript": return [javascript()];
    case "typescript": return [javascript({ typescript: true })];
    case "html": return [html()];
    case "css": return [css()];
    case "json": return [json()];
    case "python": return [python()];
    case "sql": return [sql()];
    case "markdown": return [markdown()];
    case "java": return [java()];
    case "c": return [StreamLanguage.define(cMode)];
    case "cpp": return [cpp()];
    case "text":
    default: return [];
  }
}

export default function CodeEditor({ value, language, boardStyle, fontSize, wordWrap, onChange }: Props) {
  const extensions = useMemo(() => {
    const blackboard = boardStyle === "blackboard";
    const background = blackboard ? "#1d332c" : "#fffefa";
    const foreground = blackboard ? "#edf4e9" : "#2a352f";
    const muted = blackboard ? "#82978b" : "#99a29b";
    const editorTheme = EditorView.theme({
      "&": {
        height: "100%",
        fontSize: `${fontSize}px`,
        backgroundColor: background,
        color: foreground
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
        lineHeight: "1.75"
      },
      ".cm-content": { padding: "25px 0 40px" },
      ".cm-line": { padding: "0 24px" },
      ".cm-gutters": {
        backgroundColor: background,
        color: muted,
        border: "none",
        paddingLeft: "12px"
      },
      ".cm-activeLineGutter": { color: blackboard ? "#d2e1d5" : "#58655c" },
      ".cm-activeLine": { backgroundColor: blackboard ? "#294238" : "#f4f5ee" },
      "&.cm-focused": { outline: "none" },
      ".cm-cursor": { borderLeftColor: blackboard ? "#a8ddb7" : "#237b55" },
      ".cm-selectionBackground, ::selection": {
        backgroundColor: blackboard ? "#3b6551 !important" : "#cdebd7 !important"
      },
      ".cm-searchMatch": { backgroundColor: blackboard ? "#6b6335" : "#fff0a8" }
    }, { dark: blackboard });

    return [...getLanguageExtension(language), editorTheme, ...(wordWrap ? [EditorView.lineWrapping] : [])];
  }, [language, boardStyle, fontSize, wordWrap]);

  return (
    <CodeMirror
      value={value}
      height="100%"
      theme={boardStyle === "blackboard" ? "dark" : "light"}
      extensions={extensions}
      onChange={onChange}
      basicSetup={{
        lineNumbers: true,
        foldGutter: true,
        highlightActiveLine: true,
        highlightActiveLineGutter: true,
        bracketMatching: true,
        closeBrackets: true,
        autocompletion: true,
        indentOnInput: true,
        searchKeymap: true
      }}
    />
  );
}

export type EditorLanguage =
  | "text"
  | "javascript"
  | "typescript"
  | "html"
  | "css"
  | "json"
  | "python"
  | "sql"
  | "markdown"
  | "java"
  | "c"
  | "cpp";

export type BoardStyle = "blackboard" | "whiteboard";

export type WorkspaceSnapshot = {
  content: string;
  language: EditorLanguage;
  boardStyle: BoardStyle;
  fontSize: number;
  wordWrap: boolean;
};

export const DEFAULT_SNAPSHOT: WorkspaceSnapshot = {
  content: "",
  language: "text",
  boardStyle: "blackboard",
  fontSize: 14,
  wordWrap: true
};

export const VALID_LANGUAGES: EditorLanguage[] = [
  "text", "javascript", "typescript", "html", "css", "json", "python", "sql", "markdown", "java", "c", "cpp"
];

export function isEditorLanguage(value: unknown): value is EditorLanguage {
  return typeof value === "string" && VALID_LANGUAGES.includes(value as EditorLanguage);
}

export function isBoardStyle(value: unknown): value is BoardStyle {
  return value === "blackboard" || value === "whiteboard";
}

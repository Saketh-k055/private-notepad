import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDatabasePool } from "@/lib/database";
import { isSameOriginRequest } from "@/lib/request-security";
import {
  DEFAULT_SNAPSHOT,
  isBoardStyle,
  isEditorLanguage,
  type WorkspaceSnapshot
} from "@/lib/workspace-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CONTENT_LENGTH = 2_000_000;

type WorkspaceRow = {
  content: string;
  language: WorkspaceSnapshot["language"];
  board_style: WorkspaceSnapshot["boardStyle"];
  font_size: number;
  word_wrap: boolean;
  updated_at: Date;
};

function toSnapshot(row: WorkspaceRow): WorkspaceSnapshot {
  return {
    content: row.content,
    language: row.language,
    boardStyle: row.board_style,
    fontSize: row.font_size,
    wordWrap: row.word_wrap
  };
}

function databaseUnavailable() {
  return NextResponse.json(
    { error: "The workspace database is unavailable. Check DATABASE_URL and run npm run db:setup." },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const pool = getDatabasePool();
    await pool.query(
      `INSERT INTO quietpad_documents (owner_username)
       VALUES ($1)
       ON CONFLICT (owner_username) DO NOTHING`,
      [session.sub]
    );

    const result = await pool.query<WorkspaceRow>(
      `SELECT content, language, board_style, font_size, word_wrap, updated_at
       FROM quietpad_documents
       WHERE owner_username = $1`,
      [session.sub]
    );

    const row = result.rows[0];
    if (!row) return NextResponse.json({ snapshot: DEFAULT_SNAPSHOT, updatedAt: null });

    return NextResponse.json(
      { snapshot: toSnapshot(row), updatedAt: row.updated_at.toISOString() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("QuietPad workspace load failed:", error);
    return databaseUnavailable();
  }
}

export async function PUT(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_CONTENT_LENGTH + 20_000) {
    return NextResponse.json({ error: "The document is too large to save (2 MB maximum)." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid workspace data." }, { status: 400 });
  }

  const value = body as Partial<WorkspaceSnapshot>;
  if (
    typeof value.content !== "string" ||
    Buffer.byteLength(value.content, "utf8") > MAX_CONTENT_LENGTH ||
    !isEditorLanguage(value.language) ||
    !isBoardStyle(value.boardStyle) ||
    typeof value.fontSize !== "number" || !Number.isInteger(value.fontSize) || value.fontSize < 11 || value.fontSize > 24 ||
    typeof value.wordWrap !== "boolean"
  ) {
    return NextResponse.json({ error: "Workspace data is invalid or exceeds the 2 MB content limit." }, { status: 400 });
  }

  try {
    const pool = getDatabasePool();
    const result = await pool.query<{ updated_at: Date }>(
      `INSERT INTO quietpad_documents
         (owner_username, content, language, board_style, font_size, word_wrap, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (owner_username) DO UPDATE SET
         content = EXCLUDED.content,
         language = EXCLUDED.language,
         board_style = EXCLUDED.board_style,
         font_size = EXCLUDED.font_size,
         word_wrap = EXCLUDED.word_wrap,
         updated_at = NOW()
       RETURNING updated_at`,
      [session.sub, value.content, value.language, value.boardStyle, value.fontSize, value.wordWrap]
    );

    return NextResponse.json(
      { ok: true, updatedAt: result.rows[0]?.updated_at.toISOString() ?? null },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("QuietPad workspace save failed:", error);
    return databaseUnavailable();
  }
}

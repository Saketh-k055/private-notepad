CREATE TABLE IF NOT EXISTS quietpad_documents (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_username VARCHAR(120) NOT NULL UNIQUE,
  content TEXT NOT NULL DEFAULT '',
  language VARCHAR(20) NOT NULL DEFAULT 'text'
    CHECK (language IN ('text', 'javascript', 'typescript', 'html', 'css', 'json', 'python', 'sql', 'markdown', 'java', 'c', 'cpp')),
  board_style VARCHAR(20) NOT NULL DEFAULT 'blackboard'
    CHECK (board_style IN ('blackboard', 'whiteboard')),
  font_size SMALLINT NOT NULL DEFAULT 14 CHECK (font_size BETWEEN 11 AND 24),
  word_wrap BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS quietpad_documents_updated_at_idx
  ON quietpad_documents (updated_at DESC);

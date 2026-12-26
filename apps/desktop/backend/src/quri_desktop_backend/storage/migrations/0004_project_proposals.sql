-- AI が会話の中に出した、プロジェクトの案。学ぶ人が受け入れるまで、プロジェクトは作らない。
CREATE TABLE project_proposals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT NOT NULL UNIQUE,
    thread_id INTEGER NOT NULL REFERENCES threads(id),
    title TEXT NOT NULL,
    -- まだ決まっていなければ NULL
    goal TEXT,
    -- 取り組みに固有の背景などを書いた Markdown。なければ NULL
    description TEXT,
    dismissed INTEGER NOT NULL DEFAULT 0 CHECK (dismissed IN (0, 1)),
    -- 受け入れて作ったプロジェクト。まだ受け入れていなければ NULL
    project_id INTEGER UNIQUE REFERENCES projects(id),
    created_at TEXT NOT NULL,
    CHECK (dismissed = 0 OR project_id IS NULL)
);

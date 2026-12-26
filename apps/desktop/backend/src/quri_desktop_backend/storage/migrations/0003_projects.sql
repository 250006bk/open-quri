-- 学ぶ人がゴールに向けて取り組む学習のまとまり。講座の会話などは、どのプロジェクトにも属さないままでよい。
CREATE TABLE projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    -- まだ決まっていなければ NULL
    goal TEXT,
    -- 取り組みに固有の背景などを書いた Markdown。なければ NULL
    description TEXT,
    created_at TEXT NOT NULL
);

ALTER TABLE threads ADD COLUMN project_id INTEGER REFERENCES projects(id);

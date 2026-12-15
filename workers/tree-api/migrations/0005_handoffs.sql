-- 이어하기 코드: 다른 기기에서 같은 트리를 열 때 쓰는 6글자 코드 (10분, 한 번만)
-- 코드는 해시로만 저장한다. 트리 열쇠(token)는 코드를 받은 기기에 넘겨주려고 10분 동안만 들고 있다가, 쓰거나 만료되면 지운다.
CREATE TABLE IF NOT EXISTS handoffs (
    code_hash TEXT PRIMARY KEY,
    tree_id TEXT NOT NULL,
    token TEXT NOT NULL,
    exp INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS handoffs_tree ON handoffs (tree_id);

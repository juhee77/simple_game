-- 한 트리로 여러 숲 (#147): 트리–숲 연결을 따로 둔다. trees.forest_id는 더 쓰지 않는다.
CREATE TABLE forest_members (
    forest_id TEXT    NOT NULL,
    tree_id   TEXT    NOT NULL,
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (forest_id, tree_id)
);
CREATE INDEX forest_members_tree ON forest_members (tree_id, joined_at);

INSERT OR IGNORE INTO forest_members (forest_id, tree_id, joined_at)
    SELECT forest_id, id, updated_at FROM trees WHERE forest_id IS NOT NULL;
UPDATE trees SET forest_id = NULL WHERE forest_id IS NOT NULL;

-- 숲 참여 ID (#148): 6글자, 헷갈리는 글자(0·O·1·I·L) 없이. 없던 숲은 처음 불러올 때 만든다.
ALTER TABLE forests ADD COLUMN code TEXT;
CREATE UNIQUE INDEX forests_code ON forests (code);

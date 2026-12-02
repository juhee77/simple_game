-- 편지 스티커 (#91)와 손그림 장식 (#101)
-- sticker: 0~11 스티커 번호(없으면 NULL). 스티커는 25일 전에도 주인에게 보인다(메시지만 잠김).
-- art: 손그림 획 문자열 (손그림 장식 'a.…'일 때만, 1300자 이하)
ALTER TABLE gifts ADD COLUMN sticker INTEGER;
ALTER TABLE gifts ADD COLUMN art TEXT NOT NULL DEFAULT '';

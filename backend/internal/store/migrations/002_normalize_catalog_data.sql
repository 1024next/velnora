UPDATE products SET category = 'scent', category_label = '香氛' WHERE category = 'incense';
UPDATE products SET category = 'tableware', category_label = '器皿' WHERE category = 'vessel';
UPDATE products SET category = 'light', category_label = '灯烛' WHERE category = 'candle';

UPDATE products
SET category = 'scent', category_label = '香氛', series = IF(series = '灯烛系列', '香氛蜡烛系列', series)
WHERE category = 'light' AND TRIM(burn) <> '';

UPDATE products
SET category = 'textile', category_label = '织物与家居', series = IF(series = '灯烛系列', '家居系列', series)
WHERE category = 'light';

UPDATE products
SET category_label = CASE category
  WHEN 'scent' THEN '香品与艾草'
  WHEN 'tea' THEN '茶叶与饮品'
  WHEN 'tableware' THEN '茶器与香具'
  WHEN 'textile' THEN '家居布艺'
  ELSE category_label
END
WHERE category IN ('scent', 'tea', 'tableware', 'textile');

UPDATE shop_settings
SET seo_title = 'Velnora — 香品与艾草、茶叶与饮品、茶器与香具、家居布艺生活馆'
WHERE seo_title = 'Velnora — 东方手作香氛、器皿、织物与灯烛生活馆';

UPDATE shop_settings
SET seo_description = 'Velnora 甄选香品与艾草、茶叶与饮品、茶器与香具、家居布艺好物，支持全球直邮与多币种结算。'
WHERE seo_description = 'Velnora 甄选天然线香、香氛、手工器皿、织物与灯烛，支持全球直邮与多币种结算。';

UPDATE shop_settings
SET seo_keywords = 'Velnora, 香品, 艾草, 茶叶, 茶器, 香具, 家居布艺, incense, moxa, tea, home textiles'
WHERE seo_keywords = 'Velnora, 香氛, 线香, 手工器皿, 家居织物, 灯烛, fragrance, incense, ceramic tableware, candles';

package store

import (
	"context"
	"errors"
)

// Review eligibility reasons returned to the storefront.
const (
	ReviewOK           = "ok"
	ReviewLogin        = "login"
	ReviewNotPurchased = "not_purchased"
	ReviewNotReceived  = "not_received"
)

func nullableUserID(id int64) any {
	if id <= 0 {
		return nil
	}
	return id
}

// ensureOrderUserColumn adds orders.user_id to databases created before accounts existed.
func (s *Store) ensureOrderUserColumn(ctx context.Context) error {
	var count int
	if err := s.db.QueryRowContext(
		ctx,
		`SELECT COUNT(*) FROM information_schema.COLUMNS
		 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'user_id'`,
	).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	_, err := s.db.ExecContext(ctx, `ALTER TABLE orders ADD COLUMN user_id BIGINT NULL, ADD INDEX idx_orders_user_id (user_id)`)
	return err
}

// migrateCategoryKeys normalizes legacy category keys and applies the current four storefront categories.
func (s *Store) migrateCategoryKeys(ctx context.Context) error {
	renames := []struct {
		from, to, label string
	}{
		{"incense", "scent", "香氛"},
		{"vessel", "tableware", "器皿"},
		{"candle", "light", "灯烛"},
	}
	for _, r := range renames {
		if _, err := s.db.ExecContext(
			ctx,
			`UPDATE products SET category = ?, category_label = ? WHERE category = ?`,
			r.to, r.label, r.from,
		); err != nil {
			return err
		}
	}
	updates := []string{
		`UPDATE products SET category = 'scent', category_label = '香氛', series = IF(series = '灯烛系列', '香氛蜡烛系列', series)
		 WHERE category = 'light' AND TRIM(burn) <> ''`,
		`UPDATE products SET category = 'textile', category_label = '织物与家居', series = IF(series = '灯烛系列', '家居系列', series)
		 WHERE category = 'light'`,
		`UPDATE products SET category_label = CASE category
		 WHEN 'scent' THEN '香品与艾草' WHEN 'tea' THEN '茶叶与饮品'
		 WHEN 'tableware' THEN '茶器与香具' WHEN 'textile' THEN '家居布艺'
		 ELSE category_label END
		 WHERE category IN ('scent', 'tea', 'tableware', 'textile')`,
		`UPDATE shop_settings SET seo_title = 'Velnora — 香品与艾草、茶叶与饮品、茶器与香具、家居布艺生活馆'
		 WHERE seo_title = 'Velnora — 东方手作香氛、器皿、织物与灯烛生活馆'`,
		`UPDATE shop_settings SET seo_description = 'Velnora 甄选香品与艾草、茶叶与饮品、茶器与香具、家居布艺好物，支持全球直邮与多币种结算。'
		 WHERE seo_description = 'Velnora 甄选天然线香、香氛、手工器皿、织物与灯烛，支持全球直邮与多币种结算。'`,
		`UPDATE shop_settings SET seo_keywords = 'Velnora, 香品, 艾草, 茶叶, 茶器, 香具, 家居布艺, incense, moxa, tea, home textiles'
		 WHERE seo_keywords = 'Velnora, 香氛, 线香, 手工器皿, 家居织物, 灯烛, fragrance, incense, ceramic tableware, candles'`,
	}
	for _, statement := range updates {
		if _, err := s.db.ExecContext(ctx, statement); err != nil {
			return err
		}
	}
	s.invalidateCatalog(ctx)
	return nil
}

// ensureProductColumns adds multi-image, English i18n, and SEO columns to existing MySQL databases.
func (s *Store) ensureProductColumns(ctx context.Context) error {
	productCols := []struct {
		name string
		ddl  string
	}{
		{"images", `ALTER TABLE products ADD COLUMN images TEXT NULL`},
		{"name_en", `ALTER TABLE products ADD COLUMN name_en VARCHAR(128) NOT NULL DEFAULT ''`},
		{"series_en", `ALTER TABLE products ADD COLUMN series_en VARCHAR(64) NOT NULL DEFAULT ''`},
		{"summary_en", `ALTER TABLE products ADD COLUMN summary_en VARCHAR(255) NOT NULL DEFAULT ''`},
		{"note_en", `ALTER TABLE products ADD COLUMN note_en VARCHAR(255) NOT NULL DEFAULT ''`},
		{"name_vi", `ALTER TABLE products ADD COLUMN name_vi VARCHAR(128) NOT NULL DEFAULT ''`},
		{"series_vi", `ALTER TABLE products ADD COLUMN series_vi VARCHAR(64) NOT NULL DEFAULT ''`},
		{"summary_vi", `ALTER TABLE products ADD COLUMN summary_vi VARCHAR(255) NOT NULL DEFAULT ''`},
		{"note_vi", `ALTER TABLE products ADD COLUMN note_vi VARCHAR(255) NOT NULL DEFAULT ''`},
		{"seo_title", `ALTER TABLE products ADD COLUMN seo_title VARCHAR(160) NOT NULL DEFAULT ''`},
		{"seo_description", `ALTER TABLE products ADD COLUMN seo_description VARCHAR(320) NOT NULL DEFAULT ''`},
		{"seo_keywords", `ALTER TABLE products ADD COLUMN seo_keywords VARCHAR(255) NOT NULL DEFAULT ''`},
		{"seo_title_en", `ALTER TABLE products ADD COLUMN seo_title_en VARCHAR(160) NOT NULL DEFAULT ''`},
		{"seo_description_en", `ALTER TABLE products ADD COLUMN seo_description_en VARCHAR(320) NOT NULL DEFAULT ''`},
		{"seo_keywords_en", `ALTER TABLE products ADD COLUMN seo_keywords_en VARCHAR(255) NOT NULL DEFAULT ''`},
		{"seo_title_vi", `ALTER TABLE products ADD COLUMN seo_title_vi VARCHAR(160) NOT NULL DEFAULT ''`},
		{"seo_description_vi", `ALTER TABLE products ADD COLUMN seo_description_vi VARCHAR(320) NOT NULL DEFAULT ''`},
		{"seo_keywords_vi", `ALTER TABLE products ADD COLUMN seo_keywords_vi VARCHAR(255) NOT NULL DEFAULT ''`},
	}
	for _, col := range productCols {
		var count int
		if err := s.db.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM information_schema.COLUMNS
			 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = ?`,
			col.name,
		).Scan(&count); err != nil {
			return err
		}
		if count == 0 {
			if _, err := s.db.ExecContext(ctx, col.ddl); err != nil {
				return err
			}
		}
	}

	shopCols := []struct {
		name string
		ddl  string
	}{
		{"seo_title", `ALTER TABLE shop_settings ADD COLUMN seo_title VARCHAR(160) NOT NULL DEFAULT ''`},
		{"seo_description", `ALTER TABLE shop_settings ADD COLUMN seo_description VARCHAR(320) NOT NULL DEFAULT ''`},
		{"seo_keywords", `ALTER TABLE shop_settings ADD COLUMN seo_keywords VARCHAR(255) NOT NULL DEFAULT ''`},
		{"site_url", `ALTER TABLE shop_settings ADD COLUMN site_url VARCHAR(255) NOT NULL DEFAULT ''`},
	}
	for _, col := range shopCols {
		var count int
		if err := s.db.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM information_schema.COLUMNS
			 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shop_settings' AND COLUMN_NAME = ?`,
			col.name,
		).Scan(&count); err != nil {
			return err
		}
		if count == 0 {
			if _, err := s.db.ExecContext(ctx, col.ddl); err != nil {
				return err
			}
		}
	}
	return nil
}

// OrdersOfUser returns the orders placed by a logged-in customer, newest first.
func (s *Store) OrdersOfUser(userID int64) []Order {
	out := []Order{}
	if userID <= 0 {
		return out
	}
	for _, o := range s.Orders() {
		if o.UserID == userID {
			out = append(out, o)
		}
	}
	return out
}

// ReviewEligibility tells whether a customer may review a product.
// Only customers who received (status "done") an order containing the product can review it.
func (s *Store) ReviewEligibility(userID int64, productID string) string {
	if userID <= 0 {
		return ReviewLogin
	}
	purchasedNotReceived := false
	for _, o := range s.OrdersOfUser(userID) {
		for _, item := range o.Items {
			if item.ProductID != productID {
				continue
			}
			if o.Status == "done" {
				return ReviewOK
			}
			purchasedNotReceived = true
		}
	}
	if purchasedNotReceived {
		return ReviewNotReceived
	}
	return ReviewNotPurchased
}

// ConfirmReceipt lets the owner of an order mark a shipped order as received.
func (s *Store) ConfirmReceipt(orderID string, userID int64) (Order, error) {
	order, err := s.Order(orderID)
	if err != nil {
		return Order{}, err
	}
	if userID <= 0 || order.UserID != userID {
		return Order{}, ErrNotFound
	}
	if order.Status == "done" {
		return order, nil
	}
	if order.Status != "shipped" {
		return Order{}, errors.New("订单还没发出，暂时不能确认收货")
	}
	return s.UpdateStatus(orderID, "done")
}

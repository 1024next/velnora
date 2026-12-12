package store

import "context"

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

func (s *Store) ensureFeaturedProductIndex(ctx context.Context) error {
	var count int
	if err := s.db.QueryRowContext(
		ctx,
		`SELECT COUNT(*) FROM information_schema.STATISTICS
		 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND INDEX_NAME = 'idx_products_featured_created'`,
	).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	_, err := s.db.ExecContext(ctx, `ALTER TABLE products ADD INDEX idx_products_featured_created (featured, created_at)`)
	return err
}

// ensureQueryIndexes adds composite indexes for the current read paths while
// remaining safe to call on databases that were provisioned before them.
func (s *Store) ensureQueryIndexes(ctx context.Context) error {
	indexes := []struct {
		table string
		name  string
		ddl   string
	}{
		{"orders", "idx_orders_status_id", `ALTER TABLE orders ADD INDEX idx_orders_status_id (status, id)`},
		{"orders", "idx_orders_user_created", `ALTER TABLE orders ADD INDEX idx_orders_user_created (user_id, created_at)`},
		{"order_items", "idx_order_items_order_product_qty", `ALTER TABLE order_items ADD INDEX idx_order_items_order_product_qty (order_id, product_id, qty)`},
		{"product_reviews", "idx_reviews_status_product_rating", `ALTER TABLE product_reviews ADD INDEX idx_reviews_status_product_rating (status, product_id, rating)`},
		{"user_notices", "idx_user_notices_user_created", `ALTER TABLE user_notices ADD INDEX idx_user_notices_user_created (user_id, created_at)`},
	}
	for _, index := range indexes {
		var count int
		if err := s.db.QueryRowContext(ctx,
			`SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
			index.table, index.name,
		).Scan(&count); err != nil {
			return err
		}
		if count > 0 {
			continue
		}
		if _, err := s.db.ExecContext(ctx, index.ddl); err != nil {
			return err
		}
	}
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

// ensureCustomerColumns adds customer metadata columns to existing databases.
func (s *Store) ensureCustomerColumns(ctx context.Context) error {
	columns := []struct {
		name string
		ddl  string
	}{
		{"device_type", `ALTER TABLE users ADD COLUMN device_type VARCHAR(32) NOT NULL DEFAULT ''`},
		{"ip", `ALTER TABLE users ADD COLUMN ip VARCHAR(64) NOT NULL DEFAULT ''`},
		{"ip_location", `ALTER TABLE users ADD COLUMN ip_location VARCHAR(128) NOT NULL DEFAULT ''`},
		{"last_login_at", `ALTER TABLE users ADD COLUMN last_login_at DATETIME NULL`},
	}
	for _, column := range columns {
		var count int
		if err := s.db.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM information_schema.COLUMNS
			 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = ?`,
			column.name,
		).Scan(&count); err != nil {
			return err
		}
		if count > 0 {
			continue
		}
		if _, err := s.db.ExecContext(ctx, column.ddl); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) ensureOrderWorkflowSchema(ctx context.Context) error {
	columns := []struct{ name, ddl string }{
		{"carrier", `ALTER TABLE orders ADD COLUMN carrier VARCHAR(80) NOT NULL DEFAULT ''`},
		{"tracking_number", `ALTER TABLE orders ADD COLUMN tracking_number VARCHAR(100) NOT NULL DEFAULT ''`},
		{"cancel_reason", `ALTER TABLE orders ADD COLUMN cancel_reason VARCHAR(255) NOT NULL DEFAULT ''`},
		{"return_status", `ALTER TABLE orders ADD COLUMN return_status VARCHAR(24) NOT NULL DEFAULT ''`},
		{"return_reason", `ALTER TABLE orders ADD COLUMN return_reason VARCHAR(500) NOT NULL DEFAULT ''`},
	}
	for _, column := range columns {
		var count int
		if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = ?`, column.name).Scan(&count); err != nil {
			return err
		}
		if count == 0 {
			if _, err := s.db.ExecContext(ctx, column.ddl); err != nil {
				return err
			}
		}
	}
	return nil
}

// CancelOrder releases reserved inventory only while the order is pending.

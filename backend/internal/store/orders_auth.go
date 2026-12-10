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

// ensureProductColumns adds multi-image and English i18n columns to existing MySQL databases.
func (s *Store) ensureProductColumns(ctx context.Context) error {
	cols := []struct {
		name string
		ddl  string
	}{
		{"images", `ALTER TABLE products ADD COLUMN images TEXT NULL`},
		{"name_en", `ALTER TABLE products ADD COLUMN name_en VARCHAR(128) NOT NULL DEFAULT ''`},
		{"series_en", `ALTER TABLE products ADD COLUMN series_en VARCHAR(64) NOT NULL DEFAULT ''`},
		{"summary_en", `ALTER TABLE products ADD COLUMN summary_en VARCHAR(255) NOT NULL DEFAULT ''`},
		{"note_en", `ALTER TABLE products ADD COLUMN note_en VARCHAR(255) NOT NULL DEFAULT ''`},
	}
	for _, col := range cols {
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

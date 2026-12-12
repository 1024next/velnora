package store

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"time"
)

func (s *Store) Orders() []Order {
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		out := make([]Order, 0, len(s.orders))
		for i := len(s.orders) - 1; i >= 0; i-- {
			out = append(out, s.orders[i])
		}
		return out
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return s.ordersFromDB(ctx, "")
}

func (s *Store) ordersFromDB(ctx context.Context, filter string, args ...any) []Order {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, created_at, status, total, IFNULL(discount_amount, 0), IFNULL(coupon_id, 0), contact_name, contact_phone, contact_address, contact_note, IFNULL(user_id, 0), carrier, tracking_number, cancel_reason, return_status, return_reason
		 FROM orders `+filter+` ORDER BY created_at DESC`,
		args...,
	)
	if err != nil {
		return []Order{}
	}
	out := []Order{}
	for rows.Next() {
		var o Order
		var createdAt time.Time
		if scanErr := rows.Scan(
			&o.ID, &createdAt, &o.Status, &o.Total, &o.DiscountAmount, &o.CouponID,
			&o.Contact.Name, &o.Contact.Phone, &o.Contact.Address, &o.Contact.Note, &o.UserID,
			&o.Carrier, &o.TrackingNumber, &o.CancelReason, &o.ReturnStatus, &o.ReturnReason,
		); scanErr != nil {
			continue
		}
		o.CreatedAt = createdAt.Format(time.RFC3339)
		out = append(out, o)
	}
	if rows.Err() != nil {
		_ = rows.Close()
		return []Order{}
	}
	if err := rows.Close(); err != nil {
		return []Order{}
	}
	s.loadOrderItemsForOrders(ctx, out)
	return out
}

func (s *Store) loadOrderItemsForOrders(ctx context.Context, orders []Order) {
	if len(orders) == 0 {
		return
	}
	const batchSize = 500
	for start := 0; start < len(orders); start += batchSize {
		end := min(start+batchSize, len(orders))
		batch := orders[start:end]
		positions := make(map[string]int, len(batch))
		placeholders := make([]string, len(batch))
		args := make([]any, len(batch))
		for i := range batch {
			positions[batch[i].ID] = i
			placeholders[i] = "?"
			args[i] = batch[i].ID
			batch[i].Items = []OrderItem{}
		}
		rows, err := s.db.QueryContext(ctx,
			`SELECT order_id, product_id, name, price, qty, unit FROM order_items WHERE order_id IN (`+strings.Join(placeholders, ",")+`) ORDER BY order_id, id`,
			args...,
		)
		if err != nil {
			continue
		}
		for rows.Next() {
			var orderID string
			var item OrderItem
			if err := rows.Scan(&orderID, &item.ProductID, &item.Name, &item.Price, &item.Qty, &item.Unit); err != nil {
				continue
			}
			if index, ok := positions[orderID]; ok {
				batch[index].Items = append(batch[index].Items, item)
			}
		}
		_ = rows.Close()
	}
}

func (s *Store) Order(id string) (Order, error) {
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for _, o := range s.orders {
			if o.ID == id {
				return o, nil
			}
		}
		return Order{}, ErrNotFound
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	var o Order
	var createdAt time.Time
	err := s.db.QueryRowContext(
		ctx,
		`SELECT id, created_at, status, total, IFNULL(discount_amount, 0), IFNULL(coupon_id, 0), contact_name, contact_phone, contact_address, contact_note, IFNULL(user_id, 0), carrier, tracking_number, cancel_reason, return_status, return_reason
		 FROM orders WHERE id = ?`,
		id,
	).Scan(
		&o.ID, &createdAt, &o.Status, &o.Total, &o.DiscountAmount, &o.CouponID,
		&o.Contact.Name, &o.Contact.Phone, &o.Contact.Address, &o.Contact.Note, &o.UserID,
		&o.Carrier, &o.TrackingNumber, &o.CancelReason, &o.ReturnStatus, &o.ReturnReason,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return Order{}, ErrNotFound
	}
	if err != nil {
		return Order{}, err
	}
	o.CreatedAt = createdAt.Format(time.RFC3339)
	o.Items = s.loadOrderItems(ctx, o.ID)
	return o, nil
}

func (s *Store) loadOrderItems(ctx context.Context, orderID string) []OrderItem {
	rows, err := s.db.QueryContext(
		ctx,
		`SELECT product_id, name, price, qty, unit FROM order_items WHERE order_id = ? ORDER BY id ASC`,
		orderID,
	)
	if err != nil {
		return []OrderItem{}
	}
	defer rows.Close()
	items := []OrderItem{}
	for rows.Next() {
		var item OrderItem
		if scanErr := rows.Scan(&item.ProductID, &item.Name, &item.Price, &item.Qty, &item.Unit); scanErr == nil {
			items = append(items, item)
		}
	}
	return items
}

func normalizeOrderItems(items []ItemIn) ([]ItemIn, error) {
	positions := make(map[string]int, len(items))
	normalized := make([]ItemIn, 0, min(len(items), 100))
	for _, item := range items {
		item.ProductID = strings.TrimSpace(item.ProductID)
		if item.ProductID == "" || item.Qty < 1 || item.Qty > 99 {
			return nil, ErrInvalid
		}
		if index, exists := positions[item.ProductID]; exists {
			qty := normalized[index].Qty + item.Qty
			if qty > 99 {
				return nil, ErrInvalid
			}
			normalized[index].Qty = qty
			continue
		}
		if len(normalized) >= 100 {
			return nil, ErrInvalid
		}
		positions[item.ProductID] = len(normalized)
		normalized = append(normalized, item)
	}
	return normalized, nil
}

func (s *Store) CreateOrder(items []ItemIn, contact Contact, userID, couponID int64) (Order, error) {
	if strings.TrimSpace(contact.Name) == "" || strings.TrimSpace(contact.Address) == "" || digits(contact.Phone) < 6 {
		return Order{}, ErrInvalid
	}
	if len(items) == 0 {
		return Order{}, errors.New("口袋是空的")
	}
	items, err := normalizeOrderItems(items)
	if err != nil {
		return Order{}, err
	}

	if s.db == nil {
		if couponID > 0 {
			return Order{}, ErrCouponUnavailable
		}
		s.mu.Lock()
		defer s.mu.Unlock()
		prev := clone(s.catalog)
		order := Order{
			ID:        newID("VN", true),
			UserID:    userID,
			CreatedAt: time.Now().Format(time.RFC3339),
			Status:    "pending",
			Contact: Contact{
				Name:    strings.TrimSpace(contact.Name),
				Phone:   strings.TrimSpace(contact.Phone),
				Address: strings.TrimSpace(contact.Address),
				Note:    strings.TrimSpace(contact.Note),
			},
		}
		for _, item := range items {
			if item.Qty < 1 || item.Qty > 99 {
				s.catalog = prev
				return Order{}, ErrInvalid
			}
			idx := -1
			for i := range s.catalog.Products {
				if s.catalog.Products[i].ID == item.ProductID {
					idx = i
					break
				}
			}
			if idx < 0 {
				s.catalog = prev
				return Order{}, errors.New("有一件已经下架")
			}
			p := &s.catalog.Products[idx]
			if p.Stock < item.Qty {
				s.catalog = prev
				return Order{}, ErrStock
			}
			p.Stock -= item.Qty
			order.Items = append(order.Items, OrderItem{
				ProductID: p.ID,
				Name:      p.Name,
				Price:     p.Price,
				Qty:       item.Qty,
				Unit:      p.Unit,
			})
			order.Total += p.Price * item.Qty
		}
		s.orders = append(s.orders, order)
		return order, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return Order{}, err
	}
	defer func() { _ = tx.Rollback() }()

	now := time.Now().UTC()
	order := Order{
		ID:        newID("VN", true),
		UserID:    userID,
		CreatedAt: now.Format(time.RFC3339),
		Status:    "pending",
		Contact: Contact{
			Name:    strings.TrimSpace(contact.Name),
			Phone:   strings.TrimSpace(contact.Phone),
			Address: strings.TrimSpace(contact.Address),
			Note:    strings.TrimSpace(contact.Note),
		},
	}

	productIDs := make([]any, 0, len(items))
	for _, item := range items {
		productIDs = append(productIDs, item.ProductID)
	}
	productRows, err := tx.QueryContext(ctx,
		`SELECT id, name, price, unit, stock FROM products WHERE id IN (`+sqlPlaceholders(len(items))+`) FOR UPDATE`,
		productIDs...,
	)
	if err != nil {
		return Order{}, err
	}
	type lockedProduct struct {
		name, unit   string
		price, stock int
	}
	products := make(map[string]lockedProduct, len(items))
	for productRows.Next() {
		var id string
		var product lockedProduct
		if err := productRows.Scan(&id, &product.name, &product.price, &product.unit, &product.stock); err != nil {
			_ = productRows.Close()
			return Order{}, err
		}
		products[id] = product
	}
	if err := productRows.Err(); err != nil {
		_ = productRows.Close()
		return Order{}, err
	}
	if err := productRows.Close(); err != nil {
		return Order{}, err
	}

	stockCases := make([]string, 0, len(items))
	stockArgs := make([]any, 0, len(items)*2+len(items))
	for _, item := range items {
		product, exists := products[item.ProductID]
		if !exists {
			return Order{}, errors.New("有一件已经下架")
		}
		if product.stock < item.Qty {
			return Order{}, ErrStock
		}
		stockCases = append(stockCases, "WHEN ? THEN ?")
		stockArgs = append(stockArgs, item.ProductID, item.Qty)
		order.Items = append(order.Items, OrderItem{
			ProductID: item.ProductID,
			Name:      product.name,
			Price:     product.price,
			Qty:       item.Qty,
			Unit:      product.unit,
		})
		order.Total += product.price * item.Qty
	}
	if couponID > 0 {
		var minimumSpend, discount int
		var expiresAt sql.NullTime
		var couponStatus string
		err := tx.QueryRowContext(ctx, `SELECT minimum_spend, discount_amount, expires_at, status FROM user_coupons WHERE id = ? AND user_id = ? FOR UPDATE`, couponID, userID).Scan(&minimumSpend, &discount, &expiresAt, &couponStatus)
		if errors.Is(err, sql.ErrNoRows) || err == nil && (couponStatus != "available" || expiresAt.Valid && !expiresAt.Time.After(now)) {
			return Order{}, ErrCouponUnavailable
		}
		if err != nil {
			return Order{}, err
		}
		if order.Total < minimumSpend {
			return Order{}, ErrCouponMinimumSpend
		}
		order.CouponID = couponID
		order.DiscountAmount = min(discount, order.Total)
		order.Total -= order.DiscountAmount
	}
	for _, item := range items {
		product := products[item.ProductID]
		product.stock -= item.Qty
		products[item.ProductID] = product
	}
	stockArgs = append(stockArgs, productIDs...)
	if _, err := tx.ExecContext(ctx,
		`UPDATE products SET stock = stock - CASE id `+strings.Join(stockCases, " ")+` ELSE 0 END WHERE id IN (`+sqlPlaceholders(len(items))+`)`,
		stockArgs...,
	); err != nil {
		return Order{}, err
	}
	for _, item := range items {
		product := products[item.ProductID]
		if _, err := tx.ExecContext(ctx, `INSERT INTO inventory_movements (product_id, delta, stock_before, stock_after, reason, reference_type, reference_id, actor_type, actor_id, actor_name) VALUES (?, ?, ?, ?, '顾客下单扣减', 'order', ?, 'customer', ?, '顾客')`, item.ProductID, -item.Qty, product.stock+item.Qty, product.stock, order.ID, userID); err != nil {
			return Order{}, err
		}
	}

	if _, err := tx.ExecContext(
		ctx,
		`INSERT INTO orders (id, created_at, status, total, discount_amount, coupon_id, contact_name, contact_phone, contact_address, contact_note, user_id)
		 VALUES (?, ?, ?, ?, ?, NULLIF(?, 0), ?, ?, ?, ?, ?)`,
		order.ID, now, order.Status, order.Total, order.DiscountAmount, order.CouponID,
		order.Contact.Name, order.Contact.Phone, order.Contact.Address, order.Contact.Note, nullableUserID(userID),
	); err != nil {
		return Order{}, err
	}
	if couponID > 0 {
		result, err := tx.ExecContext(ctx, `UPDATE user_coupons SET status = 'redeemed', order_id = ?, redeemed_at = ? WHERE id = ? AND user_id = ? AND status = 'available'`, order.ID, now, couponID, userID)
		if err != nil {
			return Order{}, err
		}
		if affected, _ := result.RowsAffected(); affected != 1 {
			return Order{}, ErrCouponUnavailable
		}
	}

	itemValues := make([]string, len(order.Items))
	itemArgs := make([]any, 0, len(order.Items)*6)
	for index, item := range order.Items {
		itemValues[index] = "(?, ?, ?, ?, ?, ?)"
		itemArgs = append(itemArgs, order.ID, item.ProductID, item.Name, item.Price, item.Qty, item.Unit)
	}
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO order_items (order_id, product_id, name, price, qty, unit) VALUES `+strings.Join(itemValues, ","),
		itemArgs...,
	); err != nil {
		return Order{}, err
	}

	if err := tx.Commit(); err != nil {
		return Order{}, err
	}
	s.invalidateCatalog(ctx)
	return order, nil
}

func (s *Store) UpdateStatus(id, status string) (Order, error) {
	if status != "pending" && status != "shipped" && status != "done" {
		return Order{}, ErrInvalid
	}
	current, err := s.Order(id)
	if err != nil {
		return Order{}, err
	}
	if current.Status == status {
		return current, nil
	}
	if current.Status != "shipped" || status != "done" {
		return Order{}, ErrOrderTransition
	}
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for i := range s.orders {
			if s.orders[i].ID == id {
				if s.orders[i].Status != "shipped" || status != "done" {
					return Order{}, ErrOrderTransition
				}
				s.orders[i].Status = status
				return s.orders[i], nil
			}
		}
		return Order{}, ErrNotFound
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(ctx, `UPDATE orders SET status = ? WHERE id = ? AND status = 'shipped'`, status, id)
	if err != nil {
		return Order{}, err
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		if latest, readErr := s.Order(id); readErr == nil && latest.Status == status {
			return latest, nil
		}
		return Order{}, ErrOrderTransition
	}
	return s.Order(id)
}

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
	rows, err := s.db.QueryContext(
		ctx,
		`SELECT id, created_at, status, total, contact_name, contact_phone, contact_address, contact_note, IFNULL(user_id, 0)
		 FROM orders ORDER BY created_at DESC`,
	)
	if err != nil {
		return []Order{}
	}
	defer rows.Close()

	out := []Order{}
	for rows.Next() {
		var o Order
		var createdAt time.Time
		if scanErr := rows.Scan(
			&o.ID, &createdAt, &o.Status, &o.Total,
			&o.Contact.Name, &o.Contact.Phone, &o.Contact.Address, &o.Contact.Note, &o.UserID,
		); scanErr != nil {
			continue
		}
		o.CreatedAt = createdAt.Format(time.RFC3339)
		o.Items = s.loadOrderItems(ctx, o.ID)
		out = append(out, o)
	}
	return out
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
		`SELECT id, created_at, status, total, contact_name, contact_phone, contact_address, contact_note, IFNULL(user_id, 0)
		 FROM orders WHERE id = ?`,
		id,
	).Scan(
		&o.ID, &createdAt, &o.Status, &o.Total,
		&o.Contact.Name, &o.Contact.Phone, &o.Contact.Address, &o.Contact.Note, &o.UserID,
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

func (s *Store) CreateOrder(items []ItemIn, contact Contact, userID int64) (Order, error) {
	if strings.TrimSpace(contact.Name) == "" || strings.TrimSpace(contact.Address) == "" || digits(contact.Phone) < 6 {
		return Order{}, ErrInvalid
	}
	if len(items) == 0 {
		return Order{}, errors.New("口袋是空的")
	}

	if s.db == nil {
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

	for _, item := range items {
		if item.Qty < 1 || item.Qty > 99 {
			return Order{}, ErrInvalid
		}
		var name, unit string
		var price, stock int
		err := tx.QueryRowContext(
			ctx,
			`SELECT name, price, unit, stock FROM products WHERE id = ? FOR UPDATE`,
			item.ProductID,
		).Scan(&name, &price, &unit, &stock)
		if errors.Is(err, sql.ErrNoRows) {
			return Order{}, errors.New("有一件已经下架")
		}
		if err != nil {
			return Order{}, err
		}
		if stock < item.Qty {
			return Order{}, ErrStock
		}
		if _, err := tx.ExecContext(ctx, `UPDATE products SET stock = stock - ? WHERE id = ?`, item.Qty, item.ProductID); err != nil {
			return Order{}, err
		}
		order.Items = append(order.Items, OrderItem{
			ProductID: item.ProductID,
			Name:      name,
			Price:     price,
			Qty:       item.Qty,
			Unit:      unit,
		})
		order.Total += price * item.Qty
	}

	if _, err := tx.ExecContext(
		ctx,
		`INSERT INTO orders (id, created_at, status, total, contact_name, contact_phone, contact_address, contact_note, user_id)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		order.ID, now, order.Status, order.Total,
		order.Contact.Name, order.Contact.Phone, order.Contact.Address, order.Contact.Note, nullableUserID(userID),
	); err != nil {
		return Order{}, err
	}

	for _, item := range order.Items {
		if _, err := tx.ExecContext(
			ctx,
			`INSERT INTO order_items (order_id, product_id, name, price, qty, unit) VALUES (?, ?, ?, ?, ?, ?)`,
			order.ID, item.ProductID, item.Name, item.Price, item.Qty, item.Unit,
		); err != nil {
			return Order{}, err
		}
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
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for i := range s.orders {
			if s.orders[i].ID == id {
				s.orders[i].Status = status
				return s.orders[i], nil
			}
		}
		return Order{}, ErrNotFound
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(ctx, `UPDATE orders SET status = ? WHERE id = ?`, status, id)
	if err != nil {
		return Order{}, err
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return Order{}, ErrNotFound
	}
	return s.Order(id)
}

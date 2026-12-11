package store

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"time"
)

var ErrOrderTransition = errors.New("订单状态不允许这样变更")

func (s *Store) CancelOrder(orderID string, userID int64, reason string) (Order, error) {
	reason = clipRunes(strings.TrimSpace(reason), 255)
	if userID <= 0 {
		return Order{}, ErrUnauthorized
	}
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for i := range s.orders {
			o := &s.orders[i]
			if o.ID != orderID || o.UserID != userID {
				continue
			}
			if o.Status == "cancelled" {
				return *o, nil
			}
			if o.Status != "pending" {
				return Order{}, ErrOrderTransition
			}
			for _, item := range o.Items {
				for p := range s.catalog.Products {
					if s.catalog.Products[p].ID == item.ProductID {
						s.catalog.Products[p].Stock += item.Qty
						break
					}
				}
			}
			o.Status, o.CancelReason = "cancelled", reason
			return *o, nil
		}
		return Order{}, ErrNotFound
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return Order{}, err
	}
	defer tx.Rollback()
	var owner int64
	var status string
	if err := tx.QueryRowContext(ctx, `SELECT IFNULL(user_id,0), status FROM orders WHERE id = ? FOR UPDATE`, orderID).Scan(&owner, &status); errors.Is(err, sql.ErrNoRows) {
		return Order{}, ErrNotFound
	} else if err != nil {
		return Order{}, err
	}
	if owner != userID {
		return Order{}, ErrNotFound
	}
	if status == "cancelled" {
		if err := tx.Rollback(); err != nil && !errors.Is(err, sql.ErrTxDone) {
			return Order{}, err
		}
		return s.Order(orderID)
	}
	if status != "pending" {
		return Order{}, ErrOrderTransition
	}
	rows, err := tx.QueryContext(ctx, `SELECT product_id, qty FROM order_items WHERE order_id = ?`, orderID)
	if err != nil {
		return Order{}, err
	}
	type stockRestore struct {
		productID string
		qty       int
	}
	items := make([]stockRestore, 0)
	for rows.Next() {
		var productID string
		var qty int
		if err := rows.Scan(&productID, &qty); err != nil {
			rows.Close()
			return Order{}, err
		}
		items = append(items, stockRestore{productID: productID, qty: qty})
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return Order{}, err
	}
	rows.Close()
	if len(items) > 0 {
		cases := make([]string, len(items))
		args := make([]any, 0, len(items)*2+len(items))
		productIDs := make([]any, 0, len(items))
		for i, item := range items {
			cases[i] = "WHEN ? THEN ?"
			args = append(args, item.productID, item.qty)
			productIDs = append(productIDs, item.productID)
		}
		args = append(args, productIDs...)
		if _, err := tx.ExecContext(ctx,
			`UPDATE products SET stock = stock + CASE id `+strings.Join(cases, " ")+` ELSE 0 END WHERE id IN (`+sqlPlaceholders(len(items))+`)`,
			args...,
		); err != nil {
			return Order{}, err
		}
	}
	if _, err := tx.ExecContext(ctx, `UPDATE orders SET status = 'cancelled', cancel_reason = ? WHERE id = ? AND status = 'pending'`, reason, orderID); err != nil {
		return Order{}, err
	}
	if err := tx.Commit(); err != nil {
		return Order{}, err
	}
	s.invalidateCatalog(ctx)
	return s.Order(orderID)
}

func (s *Store) RequestReturn(orderID string, userID int64, reason string) (Order, error) {
	reason = strings.TrimSpace(reason)
	if userID <= 0 {
		return Order{}, ErrUnauthorized
	}
	if utf8Length(reason) < 5 || utf8Length(reason) > 500 {
		return Order{}, ErrInvalid
	}
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for i := range s.orders {
			o := &s.orders[i]
			if o.ID != orderID || o.UserID != userID {
				continue
			}
			if o.Status != "done" || o.ReturnStatus != "" {
				return Order{}, ErrOrderTransition
			}
			o.ReturnStatus, o.ReturnReason = "requested", reason
			return *o, nil
		}
		return Order{}, ErrNotFound
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(ctx, `UPDATE orders SET return_status = 'requested', return_reason = ? WHERE id = ? AND user_id = ? AND status = 'done' AND return_status = ''`, reason, orderID, userID)
	if err != nil {
		return Order{}, err
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		if _, err := s.Order(orderID); err != nil {
			return Order{}, err
		}
		return Order{}, ErrOrderTransition
	}
	return s.Order(orderID)
}

func (s *Store) ReviewReturn(orderID, decision string) (Order, error) {
	if decision != "approved" && decision != "rejected" {
		return Order{}, ErrInvalid
	}
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for i := range s.orders {
			o := &s.orders[i]
			if o.ID != orderID {
				continue
			}
			if o.ReturnStatus != "requested" {
				return Order{}, ErrOrderTransition
			}
			o.ReturnStatus = decision
			return *o, nil
		}
		return Order{}, ErrNotFound
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(ctx, `UPDATE orders SET return_status = ? WHERE id = ? AND return_status = 'requested'`, decision, orderID)
	if err != nil {
		return Order{}, err
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		if _, err := s.Order(orderID); err != nil {
			return Order{}, err
		}
		return Order{}, ErrOrderTransition
	}
	return s.Order(orderID)
}

func utf8Length(value string) int { return len([]rune(value)) }

func (s *Store) ShipOrder(orderID, carrier, tracking string) (Order, error) {
	carrier, tracking = strings.TrimSpace(carrier), strings.TrimSpace(tracking)
	if carrier == "" || tracking == "" || utf8Length(carrier) > 80 || utf8Length(tracking) > 100 {
		return Order{}, ErrInvalid
	}
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for i := range s.orders {
			o := &s.orders[i]
			if o.ID != orderID {
				continue
			}
			if o.Status != "pending" {
				return Order{}, ErrOrderTransition
			}
			o.Status, o.Carrier, o.TrackingNumber = "shipped", carrier, tracking
			return *o, nil
		}
		return Order{}, ErrNotFound
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(ctx, `UPDATE orders SET status = 'shipped', carrier = ?, tracking_number = ? WHERE id = ? AND status = 'pending'`, carrier, tracking, orderID)
	if err != nil {
		return Order{}, err
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		if _, err := s.Order(orderID); err != nil {
			return Order{}, err
		}
		return Order{}, ErrOrderTransition
	}
	return s.Order(orderID)
}

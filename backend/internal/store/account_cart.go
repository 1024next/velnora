package store

import (
	"context"
	"time"
)

func (s *Store) ListCart(userID int64) ([]CartLine, error) {
	if userID <= 0 {
		return nil, ErrUnauthorized
	}
	if s.db == nil {
		book := memoryBookOf(userID)
		out := append([]CartLine(nil), book.cart...)
		if out == nil {
			out = []CartLine{}
		}
		return out, nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT product_id, qty FROM user_cart WHERE user_id = ? ORDER BY updated_at DESC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []CartLine{}
	for rows.Next() {
		var line CartLine
		if err := rows.Scan(&line.ProductID, &line.Qty); err != nil {
			return nil, err
		}
		out = append(out, line)
	}
	return out, rows.Err()
}

func (s *Store) ReplaceCart(userID int64, lines []CartLine) ([]CartLine, error) {
	if userID <= 0 {
		return nil, ErrUnauthorized
	}
	clean := normalizeCart(lines)
	if s.db == nil {
		bookMu.Lock()
		defer bookMu.Unlock()
		book := ensureMemoryBook(userID)
		book.cart = clean
		return append([]CartLine(nil), clean...), nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	if _, err := tx.ExecContext(ctx, `DELETE FROM user_cart WHERE user_id = ?`, userID); err != nil {
		return nil, err
	}
	for _, line := range clean {
		if _, err := tx.ExecContext(ctx, `INSERT INTO user_cart (user_id, product_id, qty) VALUES (?, ?, ?)`, userID, line.ProductID, line.Qty); err != nil {
			return nil, err
		}
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}
	return clean, nil
}

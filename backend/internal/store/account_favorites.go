package store

import (
	"context"
	"time"
)

func (s *Store) ListFavorites(userID int64) ([]string, error) {
	if userID <= 0 {
		return nil, ErrUnauthorized
	}
	if s.db == nil {
		book := memoryBookOf(userID)
		out := append([]string(nil), book.favorites...)
		if out == nil {
			out = []string{}
		}
		return out, nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT product_id FROM user_favorites WHERE user_id = ? ORDER BY created_at DESC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []string{}
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

func (s *Store) ReplaceFavorites(userID int64, ids []string) ([]string, error) {
	if userID <= 0 {
		return nil, ErrUnauthorized
	}
	clean := uniqueIDs(ids, 200)
	if s.db == nil {
		bookMu.Lock()
		defer bookMu.Unlock()
		book := ensureMemoryBook(userID)
		book.favorites = clean
		return append([]string(nil), clean...), nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	if _, err := tx.ExecContext(ctx, `DELETE FROM user_favorites WHERE user_id = ?`, userID); err != nil {
		return nil, err
	}
	for _, id := range clean {
		if _, err := tx.ExecContext(ctx, `INSERT INTO user_favorites (user_id, product_id) VALUES (?, ?)`, userID, id); err != nil {
			return nil, err
		}
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}
	return clean, nil
}

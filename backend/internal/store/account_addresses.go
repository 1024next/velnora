package store

import (
	"context"
	"database/sql"
	"errors"
	"strconv"
	"strings"
	"time"
)

func (s *Store) ListAddresses(userID int64) ([]SavedAddress, error) {
	if userID <= 0 {
		return nil, ErrUnauthorized
	}
	if s.db == nil {
		book := memoryBookOf(userID)
		out := append([]SavedAddress(nil), book.addresses...)
		if out == nil {
			out = []SavedAddress{}
		}
		return out, nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT id, name, phone, address, is_default FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, id ASC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []SavedAddress{}
	for rows.Next() {
		var item SavedAddress
		var id int64
		var isDefault int
		if err := rows.Scan(&id, &item.Name, &item.Phone, &item.Address, &isDefault); err != nil {
			return nil, err
		}
		item.ID = strconv.FormatInt(id, 10)
		item.Default = isDefault == 1
		out = append(out, item)
	}
	return out, rows.Err()
}

func (s *Store) SaveAddress(userID int64, item SavedAddress) (SavedAddress, error) {
	if userID <= 0 {
		return SavedAddress{}, ErrUnauthorized
	}
	item.Name = strings.TrimSpace(item.Name)
	item.Phone = strings.TrimSpace(item.Phone)
	item.Address = strings.TrimSpace(item.Address)
	if item.Name == "" || item.Address == "" || digits(item.Phone) < 6 {
		return SavedAddress{}, ErrInvalid
	}
	if s.db == nil {
		return saveMemoryAddress(userID, item), nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if item.ID != "" {
		id, err := strconv.ParseInt(item.ID, 10, 64)
		if err != nil || id <= 0 {
			return SavedAddress{}, ErrInvalid
		}
		_, err = s.db.ExecContext(ctx, `UPDATE user_addresses SET name = ?, phone = ?, address = ? WHERE id = ? AND user_id = ?`, item.Name, item.Phone, item.Address, id, userID)
		if err != nil {
			return SavedAddress{}, err
		}
		var isDefault int
		if err := s.db.QueryRowContext(ctx, `SELECT is_default FROM user_addresses WHERE id = ? AND user_id = ?`, id, userID).Scan(&isDefault); err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				return SavedAddress{}, ErrNotFound
			}
			return SavedAddress{}, err
		}
		item.ID = strconv.FormatInt(id, 10)
		item.Default = isDefault == 1
		return item, nil
	}

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return SavedAddress{}, err
	}
	defer tx.Rollback()
	var lockedUserID int64
	if err := tx.QueryRowContext(ctx, `SELECT id FROM users WHERE id = ? FOR UPDATE`, userID).Scan(&lockedUserID); errors.Is(err, sql.ErrNoRows) {
		return SavedAddress{}, ErrNotFound
	} else if err != nil {
		return SavedAddress{}, err
	}
	var count int
	if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM user_addresses WHERE user_id = ?`, userID).Scan(&count); err != nil {
		return SavedAddress{}, err
	}
	res, err := tx.ExecContext(ctx, `INSERT INTO user_addresses (user_id, name, phone, address, is_default) VALUES (?, ?, ?, ?, ?)`, userID, item.Name, item.Phone, item.Address, boolToInt(count == 0))
	if err != nil {
		return SavedAddress{}, err
	}
	id, err := res.LastInsertId()
	if err != nil {
		return SavedAddress{}, err
	}
	if err := tx.Commit(); err != nil {
		return SavedAddress{}, err
	}
	item.ID = strconv.FormatInt(id, 10)
	item.Default = count == 0
	return item, nil
}

func (s *Store) SetDefaultAddress(userID int64, id string) error {
	if userID <= 0 {
		return ErrUnauthorized
	}
	if s.db == nil {
		bookMu.Lock()
		defer bookMu.Unlock()
		book := memBooks[userID]
		if book == nil {
			return ErrNotFound
		}
		found := false
		for i := range book.addresses {
			book.addresses[i].Default = book.addresses[i].ID == id
			if book.addresses[i].Default {
				found = true
			}
		}
		if !found {
			return ErrNotFound
		}
		return nil
	}
	numericID, err := strconv.ParseInt(id, 10, 64)
	if err != nil || numericID <= 0 {
		return ErrNotFound
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var lockedUserID int64
	if err := tx.QueryRowContext(ctx, `SELECT id FROM users WHERE id = ? FOR UPDATE`, userID).Scan(&lockedUserID); errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	} else if err != nil {
		return err
	}
	var addressID int64
	if err := tx.QueryRowContext(ctx, `SELECT id FROM user_addresses WHERE id = ? AND user_id = ? FOR UPDATE`, numericID, userID).Scan(&addressID); errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	} else if err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE user_addresses SET is_default = 0 WHERE user_id = ?`, userID); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE user_addresses SET is_default = 1 WHERE user_id = ? AND id = ?`, userID, numericID); err != nil {
		return err
	}
	return tx.Commit()
}

func saveMemoryAddress(userID int64, item SavedAddress) SavedAddress {
	bookMu.Lock()
	defer bookMu.Unlock()
	book := ensureMemoryBook(userID)
	if item.ID == "" {
		book.nextAddr++
		item.ID = strconv.FormatInt(book.nextAddr, 10)
		item.Default = len(book.addresses) == 0
		book.addresses = append(book.addresses, item)
		return item
	}
	for i := range book.addresses {
		if book.addresses[i].ID == item.ID {
			item.Default = book.addresses[i].Default
			book.addresses[i] = item
			return item
		}
	}
	item.Default = len(book.addresses) == 0
	book.addresses = append(book.addresses, item)
	return item
}

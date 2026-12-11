package store

import (
	"context"
	"database/sql"
	"errors"
	"strconv"
	"strings"
	"sync"
	"time"
)

type SavedAddress struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Phone   string `json:"phone"`
	Address string `json:"address"`
	Default bool   `json:"default"`
}

type CartLine struct {
	ProductID string `json:"productId"`
	Qty       int    `json:"qty"`
}

type Notice struct {
	ID        string `json:"id"`
	TitleZh   string `json:"titleZh"`
	TitleEn   string `json:"titleEn"`
	TitleVi   string `json:"titleVi"`
	BodyZh    string `json:"bodyZh"`
	BodyEn    string `json:"bodyEn"`
	BodyVi    string `json:"bodyVi"`
	Link      string `json:"link"`
	Read      bool   `json:"read"`
	CreatedAt string `json:"createdAt"`
}

type NamedRef struct {
	ProductID string `json:"productId"`
	Name      string `json:"name"`
	Qty       int    `json:"qty,omitempty"`
}

type CustomerActivity struct {
	Addresses []SavedAddress `json:"addresses"`
	Favorites []NamedRef     `json:"favorites"`
	Cart      []NamedRef     `json:"cart"`
	Notices   []Notice       `json:"notices"`
}

type memoryBook struct {
	addresses []SavedAddress
	favorites []string
	cart      []CartLine
	notices   []Notice
	nextAddr  int64
}

var (
	bookMu   sync.Mutex
	memBooks = map[int64]*memoryBook{}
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

func (s *Store) ListNotices(userID int64) ([]Notice, error) {
	if userID <= 0 {
		return nil, ErrUnauthorized
	}
	if err := s.syncNotices(userID); err != nil {
		return nil, err
	}
	if s.db == nil {
		book := memoryBookOf(userID)
		out := append([]Notice(nil), book.notices...)
		if out == nil {
			out = []Notice{}
		}
		return out, nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT notice_id, title_zh, title_en, title_vi, body_zh, body_en, body_vi, link, is_read, created_at FROM user_notices WHERE user_id = ? ORDER BY created_at DESC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Notice{}
	for rows.Next() {
		var item Notice
		var read int
		var created time.Time
		if err := rows.Scan(&item.ID, &item.TitleZh, &item.TitleEn, &item.TitleVi, &item.BodyZh, &item.BodyEn, &item.BodyVi, &item.Link, &read, &created); err != nil {
			return nil, err
		}
		item.Read = read == 1
		item.CreatedAt = formatCustomerTime(created)
		out = append(out, item)
	}
	return out, rows.Err()
}

func (s *Store) SendNotice(notice Notice, allCustomers bool, customerIDs []int64) (int, error) {
	notice.TitleZh = strings.TrimSpace(notice.TitleZh)
	notice.TitleEn = strings.TrimSpace(notice.TitleEn)
	notice.TitleVi = strings.TrimSpace(notice.TitleVi)
	notice.BodyZh = strings.TrimSpace(notice.BodyZh)
	notice.BodyEn = strings.TrimSpace(notice.BodyEn)
	notice.BodyVi = strings.TrimSpace(notice.BodyVi)
	notice.Link = strings.TrimSpace(notice.Link)
	for _, value := range []struct {
		text string
		max  int
	}{{notice.TitleZh, 160}, {notice.TitleEn, 160}, {notice.TitleVi, 160}, {notice.BodyZh, 255}, {notice.BodyEn, 255}, {notice.BodyVi, 255}} {
		if value.text == "" || utf8Length(value.text) > value.max {
			return 0, ErrInvalid
		}
	}
	if len(notice.Link) > 128 || (notice.Link != "" && (!strings.HasPrefix(notice.Link, "/") || strings.HasPrefix(notice.Link, "//"))) {
		return 0, ErrInvalid
	}
	if allCustomers == (len(customerIDs) > 0) || (!allCustomers && len(customerIDs) == 0) || len(customerIDs) > 500 {
		return 0, ErrInvalid
	}
	notice.ID = newID("admin", true)
	notice.Read = false

	if s.db == nil {
		wanted := make(map[int64]bool)
		custMu.RLock()
		if allCustomers {
			for _, customer := range custUsers {
				wanted[customer.id] = true
			}
		} else {
			requested := make(map[int64]bool, len(customerIDs))
			for _, id := range customerIDs {
				if id <= 0 {
					continue
				}
				requested[id] = true
			}
			for id := range requested {
				for _, customer := range custUsers {
					if customer.id == id {
						wanted[id] = true
						break
					}
				}
			}
			if len(wanted) != len(requested) {
				custMu.RUnlock()
				return 0, ErrNotFound
			}
		}
		custMu.RUnlock()
		if len(wanted) == 0 {
			return 0, ErrNotFound
		}
		createdAt := formatCustomerTime(time.Now())
		bookMu.Lock()
		for id := range wanted {
			book := ensureMemoryBook(id)
			notice.CreatedAt = createdAt
			book.notices = append([]Notice{notice}, book.notices...)
		}
		bookMu.Unlock()
		return len(wanted), nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	var rows *sql.Rows
	if allCustomers {
		rows, err = tx.QueryContext(ctx, `SELECT id FROM users ORDER BY id`)
	} else {
		unique := make([]int64, 0, len(customerIDs))
		seen := make(map[int64]bool, len(customerIDs))
		for _, id := range customerIDs {
			if id > 0 && !seen[id] {
				seen[id] = true
				unique = append(unique, id)
			}
		}
		if len(unique) == 0 {
			return 0, ErrInvalid
		}
		args := make([]any, len(unique))
		for i, id := range unique {
			args[i] = id
		}
		rows, err = tx.QueryContext(ctx, `SELECT id FROM users WHERE id IN (`+sqlPlaceholders(len(unique))+`) ORDER BY id`, args...)
		customerIDs = unique
	}
	if err != nil {
		return 0, err
	}
	ids := make([]int64, 0)
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			_ = rows.Close()
			return 0, err
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		_ = rows.Close()
		return 0, err
	}
	if err := rows.Close(); err != nil {
		return 0, err
	}
	if len(ids) == 0 {
		return 0, ErrNotFound
	}
	if !allCustomers && len(ids) != len(customerIDs) {
		return 0, ErrNotFound
	}
	const batchSize = 500
	for start := 0; start < len(ids); start += batchSize {
		end := min(start+batchSize, len(ids))
		values := make([]string, end-start)
		args := make([]any, 0, (end-start)*9)
		for i, id := range ids[start:end] {
			values[i] = "(?, ?, ?, ?, ?, ?, ?, ?, ?)"
			args = append(args, id, notice.ID, notice.TitleZh, notice.TitleEn, notice.TitleVi, notice.BodyZh, notice.BodyEn, notice.BodyVi, notice.Link)
		}
		if _, err := tx.ExecContext(ctx, `INSERT INTO user_notices (user_id, notice_id, title_zh, title_en, title_vi, body_zh, body_en, body_vi, link) VALUES `+strings.Join(values, ","), args...); err != nil {
			return 0, err
		}
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return len(ids), nil
}

func (s *Store) MarkNoticeRead(userID int64, id string, all bool) error {
	if userID <= 0 {
		return ErrUnauthorized
	}
	if s.db == nil {
		bookMu.Lock()
		defer bookMu.Unlock()
		book := memBooks[userID]
		if book == nil {
			return nil
		}
		for i := range book.notices {
			if all || book.notices[i].ID == id {
				book.notices[i].Read = true
			}
		}
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if all {
		_, err := s.db.ExecContext(ctx, `UPDATE user_notices SET is_read = 1 WHERE user_id = ?`, userID)
		return err
	}
	_, err := s.db.ExecContext(ctx, `UPDATE user_notices SET is_read = 1 WHERE user_id = ? AND notice_id = ?`, userID, strings.TrimSpace(id))
	return err
}

func (s *Store) CustomerActivity(userID int64) (CustomerActivity, error) {
	addresses, err := s.ListAddresses(userID)
	if err != nil {
		return CustomerActivity{}, err
	}
	favoriteIDs, err := s.ListFavorites(userID)
	if err != nil {
		return CustomerActivity{}, err
	}
	cart, err := s.ListCart(userID)
	if err != nil {
		return CustomerActivity{}, err
	}
	notices, err := s.ListNotices(userID)
	if err != nil {
		return CustomerActivity{}, err
	}
	names := map[string]string{}
	for _, product := range s.Catalog().Products {
		names[product.ID] = product.Name
	}
	favorites := make([]NamedRef, 0, len(favoriteIDs))
	for _, id := range favoriteIDs {
		favorites = append(favorites, NamedRef{ProductID: id, Name: names[id]})
	}
	cartView := make([]NamedRef, 0, len(cart))
	for _, line := range cart {
		cartView = append(cartView, NamedRef{ProductID: line.ProductID, Name: names[line.ProductID], Qty: line.Qty})
	}
	return CustomerActivity{Addresses: addresses, Favorites: favorites, Cart: cartView, Notices: notices}, nil
}

func (s *Store) syncNotices(userID int64) error {
	orders := s.OrdersOfUser(userID)
	shop := s.Catalog().Shop
	wanted := make([]Notice, 0, len(orders)+1)
	for _, order := range orders {
		wanted = append(wanted, noticeForOrder(order))
	}
	if strings.TrimSpace(shop.ShipNote) != "" {
		wanted = append(wanted, Notice{
			ID:      "shop-shipping",
			TitleZh: "发货说明",
			TitleEn: "Shipping",
			TitleVi: "Vận chuyển",
			BodyZh:  shop.ShipNote,
			BodyEn:  shop.ShipNote,
			BodyVi:  shop.ShipNote,
			Link:    "/service-policy",
		})
	}
	if s.db == nil {
		bookMu.Lock()
		defer bookMu.Unlock()
		book := ensureMemoryBook(userID)
		read := map[string]bool{}
		created := map[string]string{}
		for _, item := range book.notices {
			read[item.ID] = item.Read
			created[item.ID] = item.CreatedAt
			if strings.HasPrefix(item.ID, "admin-") {
				wanted = append(wanted, item)
			}
		}
		now := formatCustomerTime(time.Now())
		for i := range wanted {
			wanted[i].Read = read[wanted[i].ID]
			if created[wanted[i].ID] != "" {
				wanted[i].CreatedAt = created[wanted[i].ID]
			} else {
				wanted[i].CreatedAt = now
			}
		}
		book.notices = wanted
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	for _, item := range wanted {
		if _, err := s.db.ExecContext(ctx, `INSERT INTO user_notices (user_id, notice_id, title_zh, title_en, title_vi, body_zh, body_en, body_vi, link)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON DUPLICATE KEY UPDATE title_zh = VALUES(title_zh), title_en = VALUES(title_en), title_vi = VALUES(title_vi), body_zh = VALUES(body_zh), body_en = VALUES(body_en), body_vi = VALUES(body_vi), link = VALUES(link)`,
			userID, item.ID, item.TitleZh, item.TitleEn, item.TitleVi, clipRunes(item.BodyZh, 255), clipRunes(item.BodyEn, 255), clipRunes(item.BodyVi, 255), item.Link,
		); err != nil {
			return err
		}
	}
	return nil
}

func noticeForOrder(order Order) Notice {
	zh, en, vi := "待发出", "Awaiting shipment", "Chờ gửi"
	switch order.Status {
	case "shipped":
		zh, en, vi = "已发出", "Shipped", "Đang giao"
	case "done":
		zh, en, vi = "已完成", "Completed", "Đã nhận"
	case "cancelled":
		zh, en, vi = "已取消", "Cancelled", "Đã hủy"
	}
	if order.ReturnStatus == "requested" {
		zh, en, vi = "售后审核中", "Return requested", "Đang yêu cầu trả hàng"
	}
	if order.ReturnStatus == "approved" {
		zh, en, vi = "售后已通过", "Return approved", "Đã duyệt trả hàng"
	}
	if order.ReturnStatus == "rejected" {
		zh, en, vi = "售后未通过", "Return declined", "Yêu cầu trả hàng bị từ chối"
	}
	count := 0
	for _, item := range order.Items {
		count += item.Qty
	}
	bodyZh := strconv.Itoa(count) + " 件 · ¥" + strconv.Itoa(order.Total)
	bodyEn := strconv.Itoa(count) + " items · ¥" + strconv.Itoa(order.Total)
	bodyVi := strconv.Itoa(count) + " món · ¥" + strconv.Itoa(order.Total)
	if order.Status == "shipped" && order.TrackingNumber != "" {
		bodyZh += " · " + order.Carrier + " " + order.TrackingNumber
		bodyEn += " · " + order.Carrier + " " + order.TrackingNumber
		bodyVi += " · " + order.Carrier + " " + order.TrackingNumber
	} else if order.Status == "cancelled" && order.CancelReason != "" {
		bodyZh += " · " + order.CancelReason
		bodyEn += " · " + order.CancelReason
		bodyVi += " · " + order.CancelReason
	} else if order.ReturnStatus != "" && order.ReturnReason != "" {
		bodyZh += " · " + order.ReturnReason
		bodyEn += " · " + order.ReturnReason
		bodyVi += " · " + order.ReturnReason
	}
	return Notice{
		ID:      "order-" + order.ID + "-" + order.Status + "-" + order.ReturnStatus,
		TitleZh: "订单 " + order.ID + " · " + zh,
		TitleEn: "Order " + order.ID + " · " + en,
		TitleVi: "Đơn " + order.ID + " · " + vi,
		BodyZh:  bodyZh,
		BodyEn:  bodyEn,
		BodyVi:  bodyVi,
		Link:    "/order/" + order.ID,
	}
}

func memoryBookOf(userID int64) memoryBook {
	bookMu.Lock()
	defer bookMu.Unlock()
	book := memBooks[userID]
	if book == nil {
		return memoryBook{}
	}
	return *book
}

func ensureMemoryBook(userID int64) *memoryBook {
	book := memBooks[userID]
	if book == nil {
		book = &memoryBook{}
		memBooks[userID] = book
	}
	return book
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

func uniqueIDs(ids []string, limit int) []string {
	out := make([]string, 0, len(ids))
	seen := map[string]struct{}{}
	for _, id := range ids {
		id = strings.TrimSpace(id)
		if id == "" || len(id) > 40 {
			continue
		}
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		out = append(out, id)
		if len(out) >= limit {
			break
		}
	}
	return out
}

func normalizeCart(lines []CartLine) []CartLine {
	out := make([]CartLine, 0, len(lines))
	seen := map[string]int{}
	for _, line := range lines {
		id := strings.TrimSpace(line.ProductID)
		if id == "" || len(id) > 40 || line.Qty < 1 {
			continue
		}
		qty := line.Qty
		if qty > 99 {
			qty = 99
		}
		if index, ok := seen[id]; ok {
			next := out[index].Qty + qty
			if next > 99 {
				next = 99
			}
			out[index].Qty = next
			continue
		}
		seen[id] = len(out)
		out = append(out, CartLine{ProductID: id, Qty: qty})
		if len(out) >= 100 {
			break
		}
	}
	return out
}

func boolToInt(value bool) int {
	if value {
		return 1
	}
	return 0
}

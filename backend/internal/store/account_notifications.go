package store

import (
	"context"
	"database/sql"
	"strconv"
	"strings"
	"time"
)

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

func (s *Store) SendNotice(notice Notice, allCustomers bool, customerIDs []int64, actor AdminUser) (SentNotification, error) {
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
			return SentNotification{}, ErrInvalid
		}
	}
	if len(notice.Link) > 128 || (notice.Link != "" && (!strings.HasPrefix(notice.Link, "/") || strings.HasPrefix(notice.Link, "//"))) {
		return SentNotification{}, ErrInvalid
	}
	if allCustomers == (len(customerIDs) > 0) || (!allCustomers && len(customerIDs) == 0) || len(customerIDs) > 500 {
		return SentNotification{}, ErrInvalid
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
				return SentNotification{}, ErrNotFound
			}
		}
		custMu.RUnlock()
		if len(wanted) == 0 {
			return SentNotification{}, ErrNotFound
		}
		createdAt := formatCustomerTime(time.Now())
		bookMu.Lock()
		for id := range wanted {
			book := ensureMemoryBook(id)
			notice.CreatedAt = createdAt
			book.notices = append([]Notice{notice}, book.notices...)
		}
		bookMu.Unlock()
		campaign := SentNotification{ID: notice.ID, TitleZh: notice.TitleZh, TitleEn: notice.TitleEn, TitleVi: notice.TitleVi, BodyZh: notice.BodyZh, BodyEn: notice.BodyEn, BodyVi: notice.BodyVi, Link: notice.Link, RecipientCount: len(wanted), CreatedBy: actor.Username, CreatedAt: createdAt}
		s.mu.Lock()
		s.sentNotifications = append([]SentNotification{campaign}, s.sentNotifications...)
		if s.notificationRecipients == nil {
			s.notificationRecipients = make(map[string][]NotificationRecipient)
		}
		bookMu.Lock()
		for id := range wanted {
			for _, customer := range custUsers {
				if customer.id == id {
					s.notificationRecipients[notice.ID] = append(s.notificationRecipients[notice.ID], NotificationRecipient{ID: id, Nickname: customer.nickname, Phone: customer.phone})
					break
				}
			}
		}
		bookMu.Unlock()
		s.mu.Unlock()
		return campaign, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return SentNotification{}, err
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
			return SentNotification{}, ErrInvalid
		}
		args := make([]any, len(unique))
		for i, id := range unique {
			args[i] = id
		}
		rows, err = tx.QueryContext(ctx, `SELECT id FROM users WHERE id IN (`+sqlPlaceholders(len(unique))+`) ORDER BY id`, args...)
		customerIDs = unique
	}
	if err != nil {
		return SentNotification{}, err
	}
	ids := make([]int64, 0)
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			_ = rows.Close()
			return SentNotification{}, err
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		_ = rows.Close()
		return SentNotification{}, err
	}
	if err := rows.Close(); err != nil {
		return SentNotification{}, err
	}
	if len(ids) == 0 {
		return SentNotification{}, ErrNotFound
	}
	if !allCustomers && len(ids) != len(customerIDs) {
		return SentNotification{}, ErrNotFound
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
			return SentNotification{}, err
		}
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO admin_notifications (id, title_zh, title_en, title_vi, body_zh, body_en, body_vi, link, recipient_count, created_by_id, created_by_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, notice.ID, notice.TitleZh, notice.TitleEn, notice.TitleVi, notice.BodyZh, notice.BodyEn, notice.BodyVi, notice.Link, len(ids), actor.ID, actor.Username); err != nil {
		return SentNotification{}, err
	}
	if err := tx.Commit(); err != nil {
		return SentNotification{}, err
	}
	return SentNotification{ID: notice.ID, TitleZh: notice.TitleZh, TitleEn: notice.TitleEn, TitleVi: notice.TitleVi, BodyZh: notice.BodyZh, BodyEn: notice.BodyEn, BodyVi: notice.BodyVi, Link: notice.Link, RecipientCount: len(ids), CreatedBy: actor.Username, CreatedAt: formatCustomerTime(time.Now())}, nil
}

func (s *Store) ListSentNotifications() ([]SentNotification, error) {
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		return append([]SentNotification(nil), s.sentNotifications...), nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT id, title_zh, title_en, title_vi, body_zh, body_en, body_vi, link, recipient_count, created_by_name, created_at FROM admin_notifications ORDER BY created_at DESC LIMIT 100`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]SentNotification, 0)
	for rows.Next() {
		var item SentNotification
		var created time.Time
		if err := rows.Scan(&item.ID, &item.TitleZh, &item.TitleEn, &item.TitleVi, &item.BodyZh, &item.BodyEn, &item.BodyVi, &item.Link, &item.RecipientCount, &item.CreatedBy, &created); err != nil {
			return nil, err
		}
		item.CreatedAt = formatCustomerTime(created)
		out = append(out, item)
	}
	return out, rows.Err()
}

func (s *Store) NotificationRecipients(id string) ([]NotificationRecipient, error) {
	id = strings.TrimSpace(id)
	if id == "" {
		return nil, ErrNotFound
	}
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		recipients, ok := s.notificationRecipients[id]
		if !ok {
			return nil, ErrNotFound
		}
		return append([]NotificationRecipient(nil), recipients...), nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	var exists int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM admin_notifications WHERE id = ?`, id).Scan(&exists); err != nil {
		return nil, err
	}
	if exists == 0 {
		return nil, ErrNotFound
	}
	rows, err := s.db.QueryContext(ctx, `SELECT u.id, u.nickname, u.phone FROM user_notices n JOIN users u ON u.id = n.user_id WHERE n.notice_id = ? ORDER BY u.id`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]NotificationRecipient, 0)
	for rows.Next() {
		var item NotificationRecipient
		if err := rows.Scan(&item.ID, &item.Nickname, &item.Phone); err != nil {
			return nil, err
		}
		out = append(out, item)
	}
	return out, rows.Err()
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

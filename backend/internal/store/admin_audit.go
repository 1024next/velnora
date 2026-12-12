package store

import (
	"context"
	"strings"
	"time"
)

type AdminAuditLog struct {
	ID         int64  `json:"id"`
	ActorID    int64  `json:"actorId"`
	ActorName  string `json:"actorName"`
	ActorRole  string `json:"actorRole"`
	Action     string `json:"action"`
	TargetType string `json:"targetType"`
	TargetID   string `json:"targetId"`
	Reason     string `json:"reason"`
	IP         string `json:"ip"`
	CreatedAt  string `json:"createdAt"`
}

func (s *Store) LogAdminAction(actor AdminUser, action, targetType, targetID, reason, ip string) error {
	if s.db == nil {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	_, err := s.db.ExecContext(ctx, `INSERT INTO admin_audit_logs (actor_id,actor_name,actor_role,action,target_type,target_id,reason,ip) VALUES (?,?,?,?,?,?,?,?)`, actor.ID, actor.Username, actor.Role, action, targetType, targetID, reason, ip)
	return err
}

func (s *Store) UpdateAdminRole(id int64, role string, actor AdminUser) (AdminUser, error) {
	if id <= 0 || !validAdminRole(role) || role == RoleSuperAdmin {
		return AdminUser{}, ErrInvalid
	}
	if actor.Role != RoleSuperAdmin {
		return AdminUser{}, ErrUnauthorized
	}
	if s.db == nil {
		memMu.Lock()
		defer memMu.Unlock()
		for name, user := range memUsers {
			if user.id == id {
				if user.role == RoleSuperAdmin {
					return AdminUser{}, ErrInvalid
				}
				user.role = role
				memUsers[name] = user
				return AdminUser{ID: id, Username: name, Role: role}, nil
			}
		}
		return AdminUser{}, ErrNotFound
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	var username, oldRole string
	if err := s.db.QueryRowContext(ctx, `SELECT username,role FROM admin_users WHERE id=?`, id).Scan(&username, &oldRole); err != nil {
		return AdminUser{}, ErrNotFound
	}
	if oldRole == RoleSuperAdmin {
		return AdminUser{}, ErrInvalid
	}
	if _, err := s.db.ExecContext(ctx, `UPDATE admin_users SET role=? WHERE id=?`, role, id); err != nil {
		return AdminUser{}, err
	}
	return AdminUser{ID: id, Username: username, Role: role}, nil
}

func (s *Store) AdminAuditLogs(limit int) ([]AdminAuditLog, error) {
	if limit < 1 || limit > 500 {
		limit = 100
	}
	if s.db == nil {
		return []AdminAuditLog{}, nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT id,actor_id,actor_name,actor_role,action,target_type,target_id,reason,ip,created_at FROM admin_audit_logs ORDER BY id DESC LIMIT ?`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]AdminAuditLog, 0)
	for rows.Next() {
		var v AdminAuditLog
		var at time.Time
		if err := rows.Scan(&v.ID, &v.ActorID, &v.ActorName, &v.ActorRole, &v.Action, &v.TargetType, &v.TargetID, &v.Reason, &v.IP, &at); err != nil {
			return nil, err
		}
		v.CreatedAt = formatCustomerTime(at)
		out = append(out, v)
	}
	return out, rows.Err()
}

type ReportOrderStatus struct {
	Status string `json:"status"`
	Count  int    `json:"count"`
	Total  int    `json:"total"`
}
type ReportProductSales struct {
	ProductID string `json:"productId"`
	Name      string `json:"name"`
	Quantity  int    `json:"quantity"`
	Revenue   int    `json:"revenue"`
}
type ReportInventory struct {
	Changes int `json:"changes"`
	Added   int `json:"added"`
	Removed int `json:"removed"`
}
type ReportAfterSales struct {
	Status string `json:"status"`
	Count  int    `json:"count"`
}
type OperationsReport struct {
	StartDate     string               `json:"startDate"`
	EndDate       string               `json:"endDate"`
	OrderStatuses []ReportOrderStatus  `json:"orderStatuses"`
	ProductSales  []ReportProductSales `json:"productSales"`
	Inventory     ReportInventory      `json:"inventory"`
	AfterSales    []ReportAfterSales   `json:"afterSales"`
}

func validDateRange(start, end string) bool {
	a, e := time.Parse("2006-01-02", start)
	if e != nil {
		return false
	}
	b, e := time.Parse("2006-01-02", end)
	return e == nil && !b.Before(a) && b.Sub(a) <= 366*24*time.Hour
}

func (s *Store) OperationsReport(start, end string) (OperationsReport, error) {
	if !validDateRange(start, end) {
		return OperationsReport{}, ErrInvalid
	}
	out := OperationsReport{StartDate: start, EndDate: end, OrderStatuses: []ReportOrderStatus{}, ProductSales: []ReportProductSales{}, AfterSales: []ReportAfterSales{}}
	if s.db == nil {
		return out, nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	from := start + " 00:00:00"
	to, _ := time.Parse("2006-01-02", end)
	to = to.AddDate(0, 0, 1)
	rows, err := s.db.QueryContext(ctx, `SELECT status,COUNT(*),COALESCE(SUM(total),0) FROM orders WHERE created_at>=? AND created_at<? GROUP BY status ORDER BY status`, from, to.Format("2006-01-02 15:04:05"))
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var v ReportOrderStatus
		if err := rows.Scan(&v.Status, &v.Count, &v.Total); err != nil {
			rows.Close()
			return out, err
		}
		out.OrderStatuses = append(out.OrderStatuses, v)
	}
	if err := rows.Close(); err != nil {
		return out, err
	}
	rows, err = s.db.QueryContext(ctx, `SELECT oi.product_id,oi.name,SUM(oi.qty),SUM(oi.qty*oi.price) FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.created_at>=? AND o.created_at<? AND o.status<>'cancelled' GROUP BY oi.product_id,oi.name ORDER BY SUM(oi.qty) DESC LIMIT 100`, from, to.Format("2006-01-02 15:04:05"))
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var v ReportProductSales
		if err := rows.Scan(&v.ProductID, &v.Name, &v.Quantity, &v.Revenue); err != nil {
			rows.Close()
			return out, err
		}
		out.ProductSales = append(out.ProductSales, v)
	}
	if err := rows.Close(); err != nil {
		return out, err
	}
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*),COALESCE(SUM(CASE WHEN delta>0 THEN delta ELSE 0 END),0),COALESCE(SUM(CASE WHEN delta<0 THEN -delta ELSE 0 END),0) FROM inventory_movements WHERE created_at>=? AND created_at<?`, from, to.Format("2006-01-02 15:04:05")).Scan(&out.Inventory.Changes, &out.Inventory.Added, &out.Inventory.Removed); err != nil {
		return out, err
	}
	rows, err = s.db.QueryContext(ctx, `SELECT return_status,COUNT(*) FROM orders WHERE created_at>=? AND created_at<? AND return_status<>'' GROUP BY return_status ORDER BY return_status`, from, to.Format("2006-01-02 15:04:05"))
	if err != nil {
		return out, err
	}
	for rows.Next() {
		var v ReportAfterSales
		if err := rows.Scan(&v.Status, &v.Count); err != nil {
			rows.Close()
			return out, err
		}
		out.AfterSales = append(out.AfterSales, v)
	}
	if err := rows.Close(); err != nil {
		return out, err
	}
	return out, nil
}

func CleanAuditText(value string) string { return strings.TrimSpace(value) }

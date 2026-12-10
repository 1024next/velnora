package store

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"golang.org/x/crypto/bcrypt"
)

const userSessionKeyPrefix = "velnora:user:session:"

type CustomerUser struct {
	ID       int64  `json:"id"`
	Phone    string `json:"phone"`
	Nickname string `json:"nickname"`
}

type CustomerAccess struct {
	IP       string
	Device   string
	Location string
}

type AdminCustomer struct {
	ID           int64  `json:"id"`
	Phone        string `json:"phone"`
	Nickname     string `json:"nickname"`
	DeviceType   string `json:"deviceType"`
	IP           string `json:"ip"`
	IPLocation   string `json:"ipLocation"`
	RegisteredAt string `json:"registeredAt"`
	LastLoginAt  string `json:"lastLoginAt"`
}

type memoryCustomer struct {
	id           int64
	phone        string
	nickname     string
	passwordHash string
	deviceType   string
	ip           string
	ipLocation   string
	registeredAt time.Time
	lastLoginAt  time.Time
}

type memoryCustomerSession struct {
	user CustomerUser
}

var (
	custMu       sync.RWMutex
	custUsers    = map[string]memoryCustomer{}
	custNextID   = int64(1)
	custSessions = map[string]memoryCustomerSession{}
)

func (s *Store) ensureCustomerSchemaAndSeed(ctx context.Context) error {
	if s.db == nil {
		custMu.Lock()
		defer custMu.Unlock()
		if _, ok := custUsers["13800138000"]; !ok {
			hash, err := bcrypt.GenerateFromPassword([]byte("123456"), bcrypt.DefaultCost)
			if err != nil {
				return err
			}
			now := time.Now()
			custUsers["13800138000"] = memoryCustomer{
				id:           custNextID,
				phone:        "13800138000",
				nickname:     "林夏",
				passwordHash: string(hash),
				registeredAt: now,
			}
			custNextID++
		}
		return nil
	}

	_, err := s.db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS users (
		id BIGINT AUTO_INCREMENT PRIMARY KEY,
		phone VARCHAR(32) NOT NULL UNIQUE,
		nickname VARCHAR(64) NOT NULL,
		password_hash VARCHAR(255) NOT NULL,
		device_type VARCHAR(32) NOT NULL DEFAULT '',
		ip VARCHAR(64) NOT NULL DEFAULT '',
		ip_location VARCHAR(128) NOT NULL DEFAULT '',
		last_login_at DATETIME NULL,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
	if err != nil {
		return err
	}
	if err := s.ensureCustomerColumns(ctx); err != nil {
		return err
	}
	_, err = s.db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS user_sessions (
		token VARCHAR(64) PRIMARY KEY,
		user_id BIGINT NOT NULL,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		INDEX idx_user_sessions_user (user_id)
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
	if err != nil {
		return err
	}
	if err := s.resetCustomersOnce(ctx); err != nil {
		return err
	}
	if err := s.ensureAccountDataSchema(ctx); err != nil {
		return err
	}

	var count int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}

	hash, err := bcrypt.GenerateFromPassword([]byte("123456"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	_, err = s.db.ExecContext(
		ctx,
		`INSERT INTO users (phone, nickname, password_hash) VALUES (?, ?, ?)`,
		"13800138000", "林夏", string(hash),
	)
	return err
}

func (s *Store) ensureCustomerColumns(ctx context.Context) error {
	columns := []struct {
		name string
		ddl  string
	}{
		{"device_type", `ALTER TABLE users ADD COLUMN device_type VARCHAR(32) NOT NULL DEFAULT ''`},
		{"ip", `ALTER TABLE users ADD COLUMN ip VARCHAR(64) NOT NULL DEFAULT ''`},
		{"ip_location", `ALTER TABLE users ADD COLUMN ip_location VARCHAR(128) NOT NULL DEFAULT ''`},
		{"last_login_at", `ALTER TABLE users ADD COLUMN last_login_at DATETIME NULL`},
	}
	for _, column := range columns {
		var count int
		if err := s.db.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM information_schema.COLUMNS
			 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = ?`,
			column.name,
		).Scan(&count); err != nil {
			return err
		}
		if count > 0 {
			continue
		}
		if _, err := s.db.ExecContext(ctx, column.ddl); err != nil {
			return err
		}
	}
	return nil
}

// resetCustomersOnce drops accounts created before device, IP, and login time existed.
func (s *Store) resetCustomersOnce(ctx context.Context) error {
	if _, err := s.db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS app_flags (
		name VARCHAR(64) PRIMARY KEY
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`); err != nil {
		return err
	}

	var count int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM app_flags WHERE name = 'customers_reset_v2'`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, `DELETE FROM user_sessions`); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM users`); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `INSERT IGNORE INTO app_flags (name) VALUES ('customers_reset_v2')`); err != nil {
		return err
	}
	if err := tx.Commit(); err != nil {
		return err
	}
	s.clearCustomerSessions(ctx)
	return nil
}

func (s *Store) RegisterCustomer(phone, password, nickname string, access CustomerAccess) (string, CustomerUser, error) {
	phone = strings.TrimSpace(phone)
	nickname = strings.TrimSpace(nickname)
	access = normalizeAccess(access)
	if digits(phone) < 6 || len(phone) > 20 {
		return "", CustomerUser{}, errors.New("请填写正确的手机号")
	}
	if len(password) < 6 || len(password) > 64 {
		return "", CustomerUser{}, errors.New("密码至少 6 位")
	}
	if nickname == "" {
		if len(phone) >= 4 {
			nickname = "顾客" + phone[len(phone)-4:]
		} else {
			nickname = "新朋友"
		}
	}
	if utf8.RuneCountInString(nickname) > 64 {
		return "", CustomerUser{}, errors.New("昵称过长")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if s.db == nil {
		custMu.Lock()
		if _, exists := custUsers[phone]; exists {
			custMu.Unlock()
			return "", CustomerUser{}, errors.New("该手机号已注册")
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
		if err != nil {
			custMu.Unlock()
			return "", CustomerUser{}, err
		}
		now := time.Now()
		id := custNextID
		custNextID++
		custUsers[phone] = memoryCustomer{
			id:           id,
			phone:        phone,
			nickname:     nickname,
			passwordHash: string(hash),
			deviceType:   access.Device,
			ip:           access.IP,
			ipLocation:   access.Location,
			registeredAt: now,
			lastLoginAt:  now,
		}
		custMu.Unlock()
		user := CustomerUser{ID: id, Phone: phone, Nickname: nickname}
		token, err := s.issueCustomerSession(ctx, user)
		if err != nil {
			return "", CustomerUser{}, err
		}
		return token, user, nil
	}

	var exists int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users WHERE phone = ?`, phone).Scan(&exists); err != nil {
		return "", CustomerUser{}, err
	}
	if exists > 0 {
		return "", CustomerUser{}, errors.New("该手机号已注册")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", CustomerUser{}, err
	}
	res, err := s.db.ExecContext(
		ctx,
		`INSERT INTO users (phone, nickname, password_hash, device_type, ip, ip_location, last_login_at) VALUES (?, ?, ?, ?, ?, ?, NOW())`,
		phone, nickname, string(hash), access.Device, access.IP, access.Location,
	)
	if err != nil {
		return "", CustomerUser{}, err
	}
	id, _ := res.LastInsertId()
	user := CustomerUser{ID: id, Phone: phone, Nickname: nickname}
	token, err := s.issueCustomerSession(ctx, user)
	if err != nil {
		return "", CustomerUser{}, err
	}
	return token, user, nil
}

func (s *Store) LoginCustomer(phone, password string, access CustomerAccess) (string, CustomerUser, error) {
	phone = strings.TrimSpace(phone)
	access = normalizeAccess(access)
	if phone == "" || password == "" {
		return "", CustomerUser{}, errors.New("手机号或密码不对")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if s.db == nil {
		custMu.Lock()
		u, ok := custUsers[phone]
		if !ok || bcrypt.CompareHashAndPassword([]byte(u.passwordHash), []byte(password)) != nil {
			custMu.Unlock()
			return "", CustomerUser{}, errors.New("手机号或密码不对")
		}
		now := time.Now()
		if access.Location != "" || u.ip != access.IP {
			u.ipLocation = access.Location
		}
		u.deviceType = access.Device
		u.ip = access.IP
		u.lastLoginAt = now
		if u.registeredAt.IsZero() {
			u.registeredAt = now
		}
		custUsers[phone] = u
		custMu.Unlock()
		user := CustomerUser{ID: u.id, Phone: u.phone, Nickname: u.nickname}
		token, err := s.issueCustomerSession(ctx, user)
		if err != nil {
			return "", CustomerUser{}, err
		}
		return token, user, nil
	}

	var user CustomerUser
	var hash string
	err := s.db.QueryRowContext(
		ctx,
		`SELECT id, phone, nickname, password_hash FROM users WHERE phone = ?`,
		phone,
	).Scan(&user.ID, &user.Phone, &user.Nickname, &hash)
	if errors.Is(err, sql.ErrNoRows) {
		return "", CustomerUser{}, errors.New("手机号或密码不对")
	}
	if err != nil {
		return "", CustomerUser{}, err
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) != nil {
		return "", CustomerUser{}, errors.New("手机号或密码不对")
	}
	if _, err := s.db.ExecContext(
		ctx,
		`UPDATE users SET device_type = ?, ip_location = CASE WHEN ? <> '' THEN ? WHEN ip = ? THEN ip_location ELSE '' END, ip = ?, last_login_at = NOW() WHERE id = ?`,
		access.Device, access.Location, access.Location, access.IP, access.IP, user.ID,
	); err != nil {
		return "", CustomerUser{}, err
	}
	token, err := s.issueCustomerSession(ctx, user)
	if err != nil {
		return "", CustomerUser{}, err
	}
	return token, user, nil
}

func (s *Store) ListCustomers() ([]AdminCustomer, error) {
	if s.db == nil {
		custMu.RLock()
		defer custMu.RUnlock()
		out := make([]AdminCustomer, 0, len(custUsers))
		for _, user := range custUsers {
			out = append(out, user.adminView())
		}
		sort.Slice(out, func(i, j int) bool { return out[i].ID > out[j].ID })
		return out, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT id, phone, nickname, device_type, ip, ip_location, created_at, last_login_at FROM users ORDER BY id DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []AdminCustomer{}
	for rows.Next() {
		var user AdminCustomer
		var registered time.Time
		var lastLogin sql.NullTime
		if err := rows.Scan(&user.ID, &user.Phone, &user.Nickname, &user.DeviceType, &user.IP, &user.IPLocation, &registered, &lastLogin); err != nil {
			return nil, err
		}
		user.RegisteredAt = formatCustomerTime(registered)
		if lastLogin.Valid {
			user.LastLoginAt = formatCustomerTime(lastLogin.Time)
		}
		out = append(out, user)
	}
	return out, rows.Err()
}

func (s *Store) UpdateCustomer(id int64, phone, nickname, password string) (AdminCustomer, error) {
	phone = strings.TrimSpace(phone)
	nickname = strings.TrimSpace(nickname)
	if id <= 0 {
		return AdminCustomer{}, ErrNotFound
	}
	if digits(phone) < 6 || len(phone) > 20 {
		return AdminCustomer{}, errors.New("请填写正确的手机号")
	}
	if nickname == "" || utf8.RuneCountInString(nickname) > 64 {
		return AdminCustomer{}, errors.New("请填写昵称")
	}
	if password != "" && (len(password) < 6 || len(password) > 64) {
		return AdminCustomer{}, errors.New("密码至少 6 位")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if s.db == nil {
		return s.updateMemoryCustomer(id, phone, nickname, password)
	}

	var currentPhone string
	err := s.db.QueryRowContext(ctx, `SELECT phone FROM users WHERE id = ?`, id).Scan(&currentPhone)
	if errors.Is(err, sql.ErrNoRows) {
		return AdminCustomer{}, ErrNotFound
	}
	if err != nil {
		return AdminCustomer{}, err
	}
	var taken int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users WHERE phone = ? AND id <> ?`, phone, id).Scan(&taken); err != nil {
		return AdminCustomer{}, err
	}
	if taken > 0 {
		return AdminCustomer{}, errors.New("该手机号已注册")
	}

	if password == "" {
		_, err = s.db.ExecContext(ctx, `UPDATE users SET phone = ?, nickname = ? WHERE id = ?`, phone, nickname, id)
	} else {
		hash, hashErr := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
		if hashErr != nil {
			return AdminCustomer{}, hashErr
		}
		_, err = s.db.ExecContext(ctx, `UPDATE users SET phone = ?, nickname = ?, password_hash = ? WHERE id = ?`, phone, nickname, string(hash), id)
	}
	if err != nil {
		return AdminCustomer{}, err
	}
	s.syncMemoryProfile(id, phone, nickname)
	return s.customerAdminByID(ctx, id)
}

func (s *Store) VerifyCustomerToken(token string) (CustomerUser, error) {
	token = strings.TrimSpace(token)
	if token == "" {
		return CustomerUser{}, ErrUnauthorized
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	if s.redis != nil {
		if raw, err := s.redis.Get(ctx, userSessionKeyPrefix+token).Result(); err == nil && raw != "" {
			if user, err := s.customerByIDString(ctx, raw); err == nil {
				return user, nil
			}
		}
	}

	custMu.RLock()
	entry, ok := custSessions[token]
	custMu.RUnlock()
	if ok {
		return entry.user, nil
	}

	if s.db != nil {
		user, err := s.customerBySession(ctx, token)
		if err == nil {
			if s.redis != nil {
				_ = s.redis.Set(ctx, userSessionKeyPrefix+token, strconv.FormatInt(user.ID, 10), 0).Err()
			}
			return user, nil
		}
	}
	return CustomerUser{}, ErrUnauthorized
}

func (s *Store) LogoutCustomer(token string) {
	token = strings.TrimSpace(token)
	if token == "" {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if s.redis != nil {
		_ = s.redis.Del(ctx, userSessionKeyPrefix+token).Err()
	}
	if s.db != nil {
		_, _ = s.db.ExecContext(ctx, `DELETE FROM user_sessions WHERE token = ?`, token)
	}
	custMu.Lock()
	delete(custSessions, token)
	custMu.Unlock()
}

func (s *Store) issueCustomerSession(ctx context.Context, user CustomerUser) (string, error) {
	buf := make([]byte, 24)
	_, _ = rand.Read(buf)
	token := hex.EncodeToString(buf)

	if s.db != nil {
		if _, err := s.db.ExecContext(ctx, `INSERT INTO user_sessions (token, user_id) VALUES (?, ?)`, token, user.ID); err != nil {
			return "", err
		}
	}
	// No TTL: customer tokens stay valid until logout.
	if s.redis != nil {
		_ = s.redis.Set(ctx, userSessionKeyPrefix+token, strconv.FormatInt(user.ID, 10), 0).Err()
	}
	custMu.Lock()
	custSessions[token] = memoryCustomerSession{user: user}
	custMu.Unlock()
	return token, nil
}

func (s *Store) customerByIDString(ctx context.Context, raw string) (CustomerUser, error) {
	id, err := strconv.ParseInt(strings.TrimSpace(raw), 10, 64)
	if err != nil || id <= 0 || s.db == nil {
		return CustomerUser{}, ErrUnauthorized
	}
	var user CustomerUser
	err = s.db.QueryRowContext(ctx, `SELECT id, phone, nickname FROM users WHERE id = ?`, id).Scan(&user.ID, &user.Phone, &user.Nickname)
	if err != nil {
		return CustomerUser{}, ErrUnauthorized
	}
	return user, nil
}

func (s *Store) customerBySession(ctx context.Context, token string) (CustomerUser, error) {
	var user CustomerUser
	err := s.db.QueryRowContext(
		ctx,
		`SELECT u.id, u.phone, u.nickname
		 FROM user_sessions s JOIN users u ON u.id = s.user_id
		 WHERE s.token = ?`,
		token,
	).Scan(&user.ID, &user.Phone, &user.Nickname)
	if err != nil {
		return CustomerUser{}, ErrUnauthorized
	}
	return user, nil
}

func (s *Store) customerAdminByID(ctx context.Context, id int64) (AdminCustomer, error) {
	var user AdminCustomer
	var registered time.Time
	var lastLogin sql.NullTime
	err := s.db.QueryRowContext(
		ctx,
		`SELECT id, phone, nickname, device_type, ip, ip_location, created_at, last_login_at FROM users WHERE id = ?`,
		id,
	).Scan(&user.ID, &user.Phone, &user.Nickname, &user.DeviceType, &user.IP, &user.IPLocation, &registered, &lastLogin)
	if errors.Is(err, sql.ErrNoRows) {
		return AdminCustomer{}, ErrNotFound
	}
	if err != nil {
		return AdminCustomer{}, err
	}
	user.RegisteredAt = formatCustomerTime(registered)
	if lastLogin.Valid {
		user.LastLoginAt = formatCustomerTime(lastLogin.Time)
	}
	return user, nil
}

func (s *Store) updateMemoryCustomer(id int64, phone, nickname, password string) (AdminCustomer, error) {
	custMu.Lock()
	defer custMu.Unlock()
	var current memoryCustomer
	found := false
	for _, user := range custUsers {
		if user.id == id {
			current = user
			found = true
			break
		}
	}
	if !found {
		return AdminCustomer{}, ErrNotFound
	}
	if other, ok := custUsers[phone]; ok && other.id != id {
		return AdminCustomer{}, errors.New("该手机号已注册")
	}
	if password != "" {
		hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
		if err != nil {
			return AdminCustomer{}, err
		}
		current.passwordHash = string(hash)
	}
	delete(custUsers, current.phone)
	current.phone = phone
	current.nickname = nickname
	custUsers[phone] = current
	for token, entry := range custSessions {
		if entry.user.ID == id {
			entry.user.Phone = phone
			entry.user.Nickname = nickname
			custSessions[token] = entry
		}
	}
	return current.adminView(), nil
}

func (s *Store) syncMemoryProfile(id int64, phone, nickname string) {
	custMu.Lock()
	defer custMu.Unlock()
	for token, entry := range custSessions {
		if entry.user.ID == id {
			entry.user.Phone = phone
			entry.user.Nickname = nickname
			custSessions[token] = entry
		}
	}
}

func (s *Store) clearCustomerSessions(ctx context.Context) {
	custMu.Lock()
	custSessions = map[string]memoryCustomerSession{}
	custMu.Unlock()
	if s.redis == nil {
		return
	}
	var cursor uint64
	for {
		keys, next, err := s.redis.Scan(ctx, cursor, userSessionKeyPrefix+"*", 100).Result()
		if err != nil {
			return
		}
		if len(keys) > 0 {
			_ = s.redis.Del(ctx, keys...).Err()
		}
		cursor = next
		if cursor == 0 {
			return
		}
	}
}

func (u memoryCustomer) adminView() AdminCustomer {
	return AdminCustomer{
		ID:           u.id,
		Phone:        u.phone,
		Nickname:     u.nickname,
		DeviceType:   u.deviceType,
		IP:           u.ip,
		IPLocation:   u.ipLocation,
		RegisteredAt: formatCustomerTime(u.registeredAt),
		LastLoginAt:  formatCustomerTime(u.lastLoginAt),
	}
}

func normalizeAccess(access CustomerAccess) CustomerAccess {
	access.IP = strings.TrimSpace(access.IP)
	access.Device = strings.TrimSpace(access.Device)
	access.Location = clipRunes(strings.TrimSpace(access.Location), 128)
	if len(access.IP) > 64 {
		access.IP = access.IP[:64]
	}
	if len(access.Device) > 32 {
		access.Device = access.Device[:32]
	}
	return access
}

func clipRunes(value string, limit int) string {
	if utf8.RuneCountInString(value) <= limit {
		return value
	}
	index := 0
	for count := 0; count < limit; count++ {
		_, size := utf8.DecodeRuneInString(value[index:])
		index += size
	}
	return value[:index]
}

func formatCustomerTime(value time.Time) string {
	if value.IsZero() {
		return ""
	}
	return value.Format(time.RFC3339)
}

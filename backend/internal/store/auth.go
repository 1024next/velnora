package store

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"strings"
	"sync"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const (
	sessionKeyPrefix = "velnora:admin:session:"
	sessionTTL       = 7 * 24 * time.Hour
)

var (
	ErrUnauthorized       = errors.New("账号或密码不对")
	ErrInvalidCredentials = errors.New("手机号或密码不对")
	ErrUserExists         = errors.New("账号已存在")
	ErrTokenMissing       = errors.New("缺少登录凭证")
	ErrTokenInvalid       = errors.New("登录凭证无效或已过期")
)

type AdminUser struct {
	ID       int64  `json:"id"`
	Username string `json:"username"`
	Role     string `json:"role"`
}

const (
	RoleSuperAdmin = "super_admin"
	RoleAdmin      = "admin"
	RoleOperator   = "operator"
	RoleSupport    = "support"
)

func validAdminRole(role string) bool {
	return role == RoleSuperAdmin || role == RoleAdmin || role == RoleOperator || role == RoleSupport
}

type memoryUser struct {
	id           int64
	username     string
	passwordHash string
	role         string
}

type memorySession struct {
	user      AdminUser
	expiresAt time.Time
}

var (
	memMu       sync.RWMutex
	memUsers    = map[string]memoryUser{}
	memNextID   = int64(1)
	memSessions = map[string]memorySession{}
)

func (s *Store) RegisterAdmin(username, password, requestedRole string) (AdminUser, error) {
	username = strings.TrimSpace(username)
	if len(username) < 3 || len(username) > 32 || len(password) < 6 || len(password) > 64 {
		return AdminUser{}, errors.New("账号至少 3 位，密码至少 6 位")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if s.db == nil {
		memMu.Lock()
		if _, exists := memUsers[username]; exists {
			memMu.Unlock()
			return AdminUser{}, ErrUserExists
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
		if err != nil {
			memMu.Unlock()
			return AdminUser{}, err
		}
		id := memNextID
		role := requestedRole
		if id == 1 {
			role = RoleSuperAdmin
		}
		if role == "" {
			role = RoleAdmin
		}
		if !validAdminRole(role) || role == RoleSuperAdmin && id != 1 {
			memMu.Unlock()
			return AdminUser{}, ErrInvalid
		}
		memNextID++
		memUsers[username] = memoryUser{id: id, username: username, passwordHash: string(hash), role: role}
		memMu.Unlock()
		user := AdminUser{ID: id, Username: username, Role: role}
		return user, nil
	}

	var exists int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM admin_users WHERE username = ?`, username).Scan(&exists); err != nil {
		return AdminUser{}, err
	}
	if exists > 0 {
		return AdminUser{}, ErrUserExists
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return AdminUser{}, err
	}
	var count int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM admin_users`).Scan(&count); err != nil {
		return AdminUser{}, err
	}
	role := requestedRole
	if count == 0 {
		role = RoleSuperAdmin
	}
	if role == "" {
		role = RoleAdmin
	}
	if !validAdminRole(role) || role == RoleSuperAdmin && count != 0 {
		return AdminUser{}, ErrInvalid
	}
	res, err := s.db.ExecContext(ctx, `INSERT INTO admin_users (username, password_hash, role) VALUES (?, ?, ?)`, username, string(hash), role)
	if err != nil {
		return AdminUser{}, err
	}
	id, _ := res.LastInsertId()
	user := AdminUser{ID: id, Username: username, Role: role}
	return user, nil
}

func (s *Store) LoginAdmin(username, password string) (string, AdminUser, error) {
	username = strings.TrimSpace(username)
	if username == "" || password == "" {
		return "", AdminUser{}, ErrUnauthorized
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if s.db == nil {
		memMu.RLock()
		u, ok := memUsers[username]
		memMu.RUnlock()
		if !ok || bcrypt.CompareHashAndPassword([]byte(u.passwordHash), []byte(password)) != nil {
			return "", AdminUser{}, ErrUnauthorized
		}
		user := AdminUser{ID: u.id, Username: u.username, Role: u.role}
		return s.issueSession(ctx, user), user, nil
	}

	var user AdminUser
	var hash string
	err := s.db.QueryRowContext(
		ctx,
		`SELECT id, username, password_hash, role FROM admin_users WHERE username = ?`,
		username,
	).Scan(&user.ID, &user.Username, &hash, &user.Role)
	if errors.Is(err, sql.ErrNoRows) {
		return "", AdminUser{}, ErrUnauthorized
	}
	if err != nil {
		return "", AdminUser{}, err
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) != nil {
		return "", AdminUser{}, ErrUnauthorized
	}

	token := s.issueSession(ctx, user)
	return token, user, nil
}

func (s *Store) VerifyAdminToken(token string) (AdminUser, error) {
	token = strings.TrimSpace(token)
	if token == "" {
		return AdminUser{}, ErrTokenMissing
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	if s.redis != nil && s.db != nil {
		if username, err := s.redis.Get(ctx, sessionKeyPrefix+token).Result(); err == nil && username != "" {
			var user AdminUser
			if err := s.db.QueryRowContext(ctx, `SELECT id, username, role FROM admin_users WHERE username = ?`, username).Scan(&user.ID, &user.Username, &user.Role); err == nil {
				return user, nil
			}
		}
	}

	memMu.RLock()
	entry, ok := memSessions[token]
	if ok {
		if current, exists := memUsers[entry.user.Username]; exists {
			entry.user.Role = current.role
		}
	}
	memMu.RUnlock()
	if ok && time.Now().Before(entry.expiresAt) {
		if s.db != nil {
			var role string
			if err := s.db.QueryRowContext(ctx, `SELECT role FROM admin_users WHERE id=?`, entry.user.ID).Scan(&role); err == nil {
				entry.user.Role = role
			}
		}
		return entry.user, nil
	}
	return AdminUser{}, ErrTokenInvalid
}

func (s *Store) ListAdmins() []AdminUser {
	if s.db == nil {
		memMu.RLock()
		defer memMu.RUnlock()
		out := make([]AdminUser, 0, len(memUsers))
		for _, u := range memUsers {
			out = append(out, AdminUser{ID: u.id, Username: u.username, Role: u.role})
		}
		return out
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT id, username, role FROM admin_users ORDER BY id ASC`)
	if err != nil {
		return []AdminUser{}
	}
	defer rows.Close()
	out := []AdminUser{}
	for rows.Next() {
		var u AdminUser
		if rows.Scan(&u.ID, &u.Username, &u.Role) == nil {
			out = append(out, u)
		}
	}
	return out
}

func (s *Store) AdminCount() (int, error) {
	if s.db == nil {
		memMu.RLock()
		defer memMu.RUnlock()
		return len(memUsers), nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	var count int
	err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM admin_users`).Scan(&count)
	return count, err
}

func (s *Store) LogoutAdmin(token string) {
	token = strings.TrimSpace(token)
	if token == "" {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if s.redis != nil {
		_ = s.redis.Del(ctx, sessionKeyPrefix+token).Err()
	}
	memMu.Lock()
	delete(memSessions, token)
	memMu.Unlock()
}

func (s *Store) issueSession(ctx context.Context, user AdminUser) string {
	buf := make([]byte, 24)
	_, _ = rand.Read(buf)
	token := hex.EncodeToString(buf)

	if s.redis != nil {
		_ = s.redis.Set(ctx, sessionKeyPrefix+token, user.Username, sessionTTL).Err()
	}
	memMu.Lock()
	memSessions[token] = memorySession{user: user, expiresAt: time.Now().Add(sessionTTL)}
	memMu.Unlock()
	return token
}

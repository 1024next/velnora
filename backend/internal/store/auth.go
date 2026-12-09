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
	ErrUnauthorized = errors.New("账号或密码不对")
	ErrUserExists   = errors.New("账号已存在")
)

type AdminUser struct {
	ID       int64  `json:"id"`
	Username string `json:"username"`
}

type memoryUser struct {
	id           int64
	username     string
	passwordHash string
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

func (s *Store) ensureAdminSchemaAndSeed(ctx context.Context, defaultUser, defaultPass string) error {
	username := strings.TrimSpace(defaultUser)
	if username == "" {
		username = "admin"
	}
	password := defaultPass
	if password == "" {
		password = "123456"
	}

	if s.db == nil {
		memMu.Lock()
		defer memMu.Unlock()
		if _, ok := memUsers[username]; !ok {
			hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
			if err != nil {
				return err
			}
			memUsers[username] = memoryUser{id: memNextID, username: username, passwordHash: string(hash)}
			memNextID++
		}
		return nil
	}

	_, err := s.db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS admin_users (
		id BIGINT AUTO_INCREMENT PRIMARY KEY,
		username VARCHAR(64) NOT NULL UNIQUE,
		password_hash VARCHAR(255) NOT NULL,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
	if err != nil {
		return err
	}

	var count int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM admin_users`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	_, err = s.db.ExecContext(
		ctx,
		`INSERT INTO admin_users (username, password_hash) VALUES (?, ?)`,
		username, string(hash),
	)
	return err
}

func (s *Store) RegisterAdmin(username, password string) (string, AdminUser, error) {
	username = strings.TrimSpace(username)
	if len(username) < 3 || len(username) > 32 || len(password) < 6 || len(password) > 64 {
		return "", AdminUser{}, errors.New("账号至少 3 位，密码至少 6 位")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if s.db == nil {
		memMu.Lock()
		if _, exists := memUsers[username]; exists {
			memMu.Unlock()
			return "", AdminUser{}, ErrUserExists
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
		if err != nil {
			memMu.Unlock()
			return "", AdminUser{}, err
		}
		id := memNextID
		memNextID++
		memUsers[username] = memoryUser{id: id, username: username, passwordHash: string(hash)}
		memMu.Unlock()
		user := AdminUser{ID: id, Username: username}
		return s.issueSession(ctx, user), user, nil
	}

	var exists int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM admin_users WHERE username = ?`, username).Scan(&exists); err != nil {
		return "", AdminUser{}, err
	}
	if exists > 0 {
		return "", AdminUser{}, ErrUserExists
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", AdminUser{}, err
	}
	res, err := s.db.ExecContext(ctx, `INSERT INTO admin_users (username, password_hash) VALUES (?, ?)`, username, string(hash))
	if err != nil {
		return "", AdminUser{}, err
	}
	id, _ := res.LastInsertId()
	user := AdminUser{ID: id, Username: username}
	token := s.issueSession(ctx, user)
	return token, user, nil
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
		user := AdminUser{ID: u.id, Username: u.username}
		return s.issueSession(ctx, user), user, nil
	}

	var user AdminUser
	var hash string
	err := s.db.QueryRowContext(
		ctx,
		`SELECT id, username, password_hash FROM admin_users WHERE username = ?`,
		username,
	).Scan(&user.ID, &user.Username, &hash)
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
		return AdminUser{}, ErrUnauthorized
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	if s.redis != nil && s.db != nil {
		if username, err := s.redis.Get(ctx, sessionKeyPrefix+token).Result(); err == nil && username != "" {
			var user AdminUser
			if err := s.db.QueryRowContext(ctx, `SELECT id, username FROM admin_users WHERE username = ?`, username).Scan(&user.ID, &user.Username); err == nil {
				return user, nil
			}
		}
	}

	memMu.RLock()
	entry, ok := memSessions[token]
	memMu.RUnlock()
	if ok && time.Now().Before(entry.expiresAt) {
		return entry.user, nil
	}
	return AdminUser{}, ErrUnauthorized
}

func (s *Store) ListAdmins() []AdminUser {
	if s.db == nil {
		memMu.RLock()
		defer memMu.RUnlock()
		out := make([]AdminUser, 0, len(memUsers))
		for _, u := range memUsers {
			out = append(out, AdminUser{ID: u.id, Username: u.username})
		}
		return out
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT id, username FROM admin_users ORDER BY id ASC`)
	if err != nil {
		return []AdminUser{}
	}
	defer rows.Close()
	out := []AdminUser{}
	for rows.Next() {
		var u AdminUser
		if rows.Scan(&u.ID, &u.Username) == nil {
			out = append(out, u)
		}
	}
	return out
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

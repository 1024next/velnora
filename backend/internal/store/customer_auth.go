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

const userSessionKeyPrefix = "velnora:user:session:"

type CustomerUser struct {
	ID       int64  `json:"id"`
	Phone    string `json:"phone"`
	Nickname string `json:"nickname"`
}

type memoryCustomer struct {
	id           int64
	phone        string
	nickname     string
	passwordHash string
}

type memoryCustomerSession struct {
	user      CustomerUser
	expiresAt time.Time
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
			custUsers["13800138000"] = memoryCustomer{
				id:           custNextID,
				phone:        "13800138000",
				nickname:     "林夏",
				passwordHash: string(hash),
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
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
	if err != nil {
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

func (s *Store) RegisterCustomer(phone, password, nickname string) (string, CustomerUser, error) {
	phone = strings.TrimSpace(phone)
	nickname = strings.TrimSpace(nickname)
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
		id := custNextID
		custNextID++
		custUsers[phone] = memoryCustomer{id: id, phone: phone, nickname: nickname, passwordHash: string(hash)}
		custMu.Unlock()
		user := CustomerUser{ID: id, Phone: phone, Nickname: nickname}
		return s.issueCustomerSession(ctx, user), user, nil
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
	res, err := s.db.ExecContext(ctx, `INSERT INTO users (phone, nickname, password_hash) VALUES (?, ?, ?)`, phone, nickname, string(hash))
	if err != nil {
		return "", CustomerUser{}, err
	}
	id, _ := res.LastInsertId()
	user := CustomerUser{ID: id, Phone: phone, Nickname: nickname}
	return s.issueCustomerSession(ctx, user), user, nil
}

func (s *Store) LoginCustomer(phone, password string) (string, CustomerUser, error) {
	phone = strings.TrimSpace(phone)
	if phone == "" || password == "" {
		return "", CustomerUser{}, errors.New("手机号或密码不对")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if s.db == nil {
		custMu.RLock()
		u, ok := custUsers[phone]
		custMu.RUnlock()
		if !ok || bcrypt.CompareHashAndPassword([]byte(u.passwordHash), []byte(password)) != nil {
			return "", CustomerUser{}, errors.New("手机号或密码不对")
		}
		user := CustomerUser{ID: u.id, Phone: u.phone, Nickname: u.nickname}
		return s.issueCustomerSession(ctx, user), user, nil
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
	return s.issueCustomerSession(ctx, user), user, nil
}

func (s *Store) VerifyCustomerToken(token string) (CustomerUser, error) {
	token = strings.TrimSpace(token)
	if token == "" {
		return CustomerUser{}, ErrUnauthorized
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	if s.redis != nil && s.db != nil {
		if phone, err := s.redis.Get(ctx, userSessionKeyPrefix+token).Result(); err == nil && phone != "" {
			var user CustomerUser
			if err := s.db.QueryRowContext(ctx, `SELECT id, phone, nickname FROM users WHERE phone = ?`, phone).Scan(&user.ID, &user.Phone, &user.Nickname); err == nil {
				return user, nil
			}
		}
	}

	custMu.RLock()
	entry, ok := custSessions[token]
	custMu.RUnlock()
	if ok && time.Now().Before(entry.expiresAt) {
		return entry.user, nil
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
	custMu.Lock()
	delete(custSessions, token)
	custMu.Unlock()
}

func (s *Store) issueCustomerSession(ctx context.Context, user CustomerUser) string {
	buf := make([]byte, 24)
	_, _ = rand.Read(buf)
	token := hex.EncodeToString(buf)

	if s.redis != nil {
		_ = s.redis.Set(ctx, userSessionKeyPrefix+token, user.Phone, sessionTTL).Err()
	}
	custMu.Lock()
	custSessions[token] = memoryCustomerSession{user: user, expiresAt: time.Now().Add(sessionTTL)}
	custMu.Unlock()
	return token
}

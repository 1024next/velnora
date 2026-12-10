package store

import (
	"context"
	"errors"
	"strings"
	"sync"
	"time"
)

type SupportMessage struct {
	ID           int64  `json:"id"`
	SessionID    string `json:"sessionId"`
	CustomerName string `json:"customerName"`
	Sender       string `json:"sender"` // "user" | "agent"
	Content      string `json:"content"`
	CreatedAt    string `json:"createdAt"`
}

type SupportThread struct {
	SessionID    string `json:"sessionId"`
	CustomerName string `json:"customerName"`
	LastMessage  string `json:"lastMessage"`
	LastAt       string `json:"lastAt"`
	Count        int    `json:"count"`
}

var (
	supportMu     sync.RWMutex
	memSupport    = map[string][]SupportMessage{}
	supportNextID = int64(1)
)

func (s *Store) ensureSupportSchema(ctx context.Context) error {
	if s.db == nil {
		return nil
	}
	_, err := s.db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS support_messages (
		id BIGINT AUTO_INCREMENT PRIMARY KEY,
		session_id VARCHAR(64) NOT NULL,
		customer_name VARCHAR(64) NOT NULL DEFAULT '',
		sender VARCHAR(16) NOT NULL,
		content TEXT NOT NULL,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		INDEX idx_support_session (session_id)
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
	return err
}

func (s *Store) SupportMessages(sessionID string) ([]SupportMessage, error) {
	sessionID = strings.TrimSpace(sessionID)
	if sessionID == "" {
		return []SupportMessage{}, nil
	}
	if s.db == nil {
		supportMu.RLock()
		list := append([]SupportMessage(nil), memSupport[sessionID]...)
		supportMu.RUnlock()
		return list, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(
		ctx,
		`SELECT id, session_id, customer_name, sender, content, DATE_FORMAT(created_at, '%Y-%m-%d %H:%i')
		 FROM support_messages WHERE session_id = ? ORDER BY id ASC`,
		sessionID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []SupportMessage{}
	for rows.Next() {
		var m SupportMessage
		if err := rows.Scan(&m.ID, &m.SessionID, &m.CustomerName, &m.Sender, &m.Content, &m.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, m)
	}
	return out, nil
}

func (s *Store) AddSupportMessage(sessionID, customerName, sender, content string) (SupportMessage, error) {
	sessionID = strings.TrimSpace(sessionID)
	customerName = strings.TrimSpace(customerName)
	content = strings.TrimSpace(content)
	if sessionID == "" || content == "" {
		return SupportMessage{}, errors.New("消息内容不能为空")
	}
	if sender != "agent" {
		sender = "user"
	}
	if customerName == "" {
		customerName = "访客"
	}
	nowStr := time.Now().Format("2006-01-02 15:04")

	if s.db == nil {
		supportMu.Lock()
		supportNextID++
		msg := SupportMessage{
			ID:           supportNextID,
			SessionID:    sessionID,
			CustomerName: customerName,
			Sender:       sender,
			Content:      content,
			CreatedAt:    nowStr,
		}
		memSupport[sessionID] = append(memSupport[sessionID], msg)
		supportMu.Unlock()
		return msg, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(
		ctx,
		`INSERT INTO support_messages (session_id, customer_name, sender, content) VALUES (?, ?, ?, ?)`,
		sessionID, customerName, sender, content,
	)
	if err != nil {
		return SupportMessage{}, err
	}
	id, _ := res.LastInsertId()
	return SupportMessage{
		ID:           id,
		SessionID:    sessionID,
		CustomerName: customerName,
		Sender:       sender,
		Content:      content,
		CreatedAt:    nowStr,
	}, nil
}

func (s *Store) SupportThreads() ([]SupportThread, error) {
	if s.db == nil {
		supportMu.RLock()
		out := make([]SupportThread, 0, len(memSupport))
		for sid, list := range memSupport {
			if len(list) == 0 {
				continue
			}
			last := list[len(list)-1]
			name := list[0].CustomerName
			for _, m := range list {
				if m.Sender == "user" && m.CustomerName != "" {
					name = m.CustomerName
				}
			}
			out = append(out, SupportThread{
				SessionID:    sid,
				CustomerName: name,
				LastMessage:  last.Content,
				LastAt:       last.CreatedAt,
				Count:        len(list),
			})
		}
		supportMu.RUnlock()
		return out, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(
		ctx,
		`SELECT m.session_id,
		        COALESCE((SELECT customer_name FROM support_messages WHERE session_id = m.session_id AND sender = 'user' ORDER BY id DESC LIMIT 1), m.customer_name) AS cname,
		        m.content,
		        DATE_FORMAT(m.created_at, '%Y-%m-%d %H:%i'),
		        (SELECT COUNT(*) FROM support_messages WHERE session_id = m.session_id) AS cnt
		 FROM support_messages m
		 INNER JOIN (
		   SELECT session_id, MAX(id) AS max_id FROM support_messages GROUP BY session_id
		 ) latest ON m.id = latest.max_id
		 ORDER BY m.id DESC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []SupportThread{}
	for rows.Next() {
		var t SupportThread
		if err := rows.Scan(&t.SessionID, &t.CustomerName, &t.LastMessage, &t.LastAt, &t.Count); err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, nil
}

package store

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"
)

type Review struct {
	ID               int64  `json:"id"`
	ProductID        string `json:"productId"`
	Author           string `json:"author"`
	Rating           int    `json:"rating"`
	Content          string `json:"content"`
	CreatedAt        string `json:"createdAt"`
	Status           string `json:"status"`
	ModerationReason string `json:"moderationReason,omitempty"`
	ModeratedBy      string `json:"moderatedBy,omitempty"`
	ModeratedAt      string `json:"moderatedAt,omitempty"`
}

var (
	reviewMu     sync.RWMutex
	memReviews   = map[string][]Review{}
	reviewNextID = int64(100)
)

func (s *Store) Reviews(productID string) ([]Review, error) {
	productID = strings.TrimSpace(productID)
	if productID == "" {
		return nil, ErrInvalid
	}

	if s.db == nil {
		reviewMu.RLock()
		custom := make([]Review, 0)
		for _, rev := range memReviews[productID] {
			if rev.Status == "" || rev.Status == "visible" {
				custom = append(custom, rev)
			}
		}
		reviewMu.RUnlock()
		return custom, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(
		ctx,
		`SELECT id, product_id, author, rating, content, DATE_FORMAT(created_at, '%Y-%m-%d'), status
		 FROM product_reviews WHERE product_id = ? AND status = 'visible' ORDER BY id DESC`,
		productID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []Review
	for rows.Next() {
		var r Review
		if err := rows.Scan(&r.ID, &r.ProductID, &r.Author, &r.Rating, &r.Content, &r.CreatedAt, &r.Status); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, nil
}

func (s *Store) AddReview(productID, author string, rating int, content string) (Review, error) {
	productID = strings.TrimSpace(productID)
	author = strings.TrimSpace(author)
	content = strings.TrimSpace(content)
	if productID == "" || content == "" {
		return Review{}, errors.New("请填写评价内容")
	}
	if rating < 1 || rating > 5 {
		rating = 5
	}
	if author == "" {
		author = "匿名顾客"
	}

	nowStr := time.Now().Format("2006-01-02")

	if s.db == nil {
		reviewMu.Lock()
		reviewNextID++
		rev := Review{
			ID:        reviewNextID,
			ProductID: productID,
			Author:    author,
			Rating:    rating,
			Content:   content,
			CreatedAt: nowStr,
			Status:    "visible",
		}
		memReviews[productID] = append([]Review{rev}, memReviews[productID]...)
		reviewMu.Unlock()
		return rev, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(
		ctx,
		`INSERT INTO product_reviews (product_id, author, rating, content, status) VALUES (?, ?, ?, ?, 'visible')`,
		productID, author, rating, content,
	)
	if err != nil {
		return Review{}, fmt.Errorf("save review: %w", err)
	}
	id, _ := res.LastInsertId()
	return Review{
		ID:        id,
		ProductID: productID,
		Author:    author,
		Rating:    rating,
		Content:   content,
		CreatedAt: nowStr,
		Status:    "visible",
	}, nil
}

// AllReviews returns all customer-submitted reviews across all products, newest first.
func (s *Store) AllReviews() ([]Review, error) {
	if s.db == nil {
		reviewMu.RLock()
		out := []Review{}
		for _, list := range memReviews {
			out = append(out, list...)
		}
		reviewMu.RUnlock()
		return out, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(
		ctx,
		`SELECT id, product_id, author, rating, content, DATE_FORMAT(created_at, '%Y-%m-%d'), status, moderation_reason, IFNULL((SELECT username FROM admin_users WHERE admin_users.id = product_reviews.moderated_by), ''), IFNULL(DATE_FORMAT(moderated_at, '%Y-%m-%d %H:%i:%s'), '')
		 FROM product_reviews ORDER BY id DESC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []Review{}
	for rows.Next() {
		var r Review
		if err := rows.Scan(&r.ID, &r.ProductID, &r.Author, &r.Rating, &r.Content, &r.CreatedAt, &r.Status, &r.ModerationReason, &r.ModeratedBy, &r.ModeratedAt); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, nil
}

// DeleteReview deletes a customer review by ID.
func (s *Store) DeleteReview(id int64) error {
	if id <= 0 {
		return ErrNotFound
	}
	if s.db == nil {
		reviewMu.Lock()
		defer reviewMu.Unlock()
		for pid, list := range memReviews {
			for i, r := range list {
				if r.ID == id {
					memReviews[pid] = append(list[:i], list[i+1:]...)
					return nil
				}
			}
		}
		return ErrNotFound
	}

	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(ctx, `DELETE FROM product_reviews WHERE id = ?`, id)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) ModerateReview(id int64, status, reason string, actor AdminUser) (Review, error) {
	if id <= 0 || (status != "visible" && status != "hidden") {
		return Review{}, ErrInvalid
	}
	reason = strings.TrimSpace(reason)
	if status == "hidden" && (reason == "" || len([]rune(reason)) > 255) {
		return Review{}, errors.New("隐藏评价请填写处理原因（最多 255 字）")
	}
	if s.db == nil {
		reviewMu.Lock()
		defer reviewMu.Unlock()
		for _, list := range memReviews {
			for i := range list {
				if list[i].ID == id {
					list[i].Status = status
					list[i].ModerationReason = reason
					list[i].ModeratedBy = actor.Username
					list[i].ModeratedAt = time.Now().Format("2006-01-02 15:04:05")
					return list[i], nil
				}
			}
		}
		return Review{}, ErrNotFound
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(ctx, `UPDATE product_reviews SET status=?, moderation_reason=?, moderated_by=?, moderated_at=NOW() WHERE id=?`, status, reason, actor.ID, id)
	if err != nil {
		return Review{}, err
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		return Review{}, ErrNotFound
	}
	var out Review
	err = s.db.QueryRowContext(ctx, `SELECT id,product_id,author,rating,content,DATE_FORMAT(created_at,'%Y-%m-%d'),status,moderation_reason,IFNULL((SELECT username FROM admin_users WHERE id=moderated_by),''),DATE_FORMAT(moderated_at,'%Y-%m-%d %H:%i:%s') FROM product_reviews WHERE id=?`, id).Scan(&out.ID, &out.ProductID, &out.Author, &out.Rating, &out.Content, &out.CreatedAt, &out.Status, &out.ModerationReason, &out.ModeratedBy, &out.ModeratedAt)
	if err != nil {
		return Review{}, err
	}
	return out, nil
}

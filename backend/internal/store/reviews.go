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
	ID        int64  `json:"id"`
	ProductID string `json:"productId"`
	Author    string `json:"author"`
	Rating    int    `json:"rating"`
	Content   string `json:"content"`
	CreatedAt string `json:"createdAt"`
}

var (
	reviewMu     sync.RWMutex
	memReviews   = map[string][]Review{}
	reviewNextID = int64(100)
)

func defaultReviewsFor(productID string) []Review {
	return []Review{
		{
			ID:        1,
			ProductID: productID,
			Author:    "林夏",
			Rating:    5,
			Content:   "包装很用心，实物比图片更有质感，味道清淡不冲鼻，放在书房刚刚好。",
			CreatedAt: "2026-12-06",
		},
		{
			ID:        2,
			ProductID: productID,
			Author:    "周予安",
			Rating:    5,
			Content:   "发货很快，第二天就收到了，细节做工很扎实，准备再回购一件送朋友。",
			CreatedAt: "2026-12-03",
		},
	}
}

func (s *Store) ensureReviewSchema(ctx context.Context) error {
	if s.db == nil {
		return nil
	}
	_, err := s.db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS product_reviews (
		id BIGINT AUTO_INCREMENT PRIMARY KEY,
		product_id VARCHAR(64) NOT NULL,
		author VARCHAR(64) NOT NULL,
		rating TINYINT NOT NULL,
		content TEXT NOT NULL,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		INDEX idx_reviews_product (product_id)
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
	return err
}

func (s *Store) Reviews(productID string) ([]Review, error) {
	productID = strings.TrimSpace(productID)
	if productID == "" {
		return nil, ErrInvalid
	}

	if s.db == nil {
		reviewMu.RLock()
		custom := append([]Review(nil), memReviews[productID]...)
		reviewMu.RUnlock()
		return append(custom, defaultReviewsFor(productID)...), nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(
		ctx,
		`SELECT id, product_id, author, rating, content, DATE_FORMAT(created_at, '%Y-%m-%d')
		 FROM product_reviews WHERE product_id = ? ORDER BY id DESC`,
		productID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []Review
	for rows.Next() {
		var r Review
		if err := rows.Scan(&r.ID, &r.ProductID, &r.Author, &r.Rating, &r.Content, &r.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return append(out, defaultReviewsFor(productID)...), nil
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
		}
		memReviews[productID] = append([]Review{rev}, memReviews[productID]...)
		reviewMu.Unlock()
		return rev, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(
		ctx,
		`INSERT INTO product_reviews (product_id, author, rating, content) VALUES (?, ?, ?, ?)`,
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
		`SELECT id, product_id, author, rating, content, DATE_FORMAT(created_at, '%Y-%m-%d')
		 FROM product_reviews ORDER BY id DESC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []Review{}
	for rows.Next() {
		var r Review
		if err := rows.Scan(&r.ID, &r.ProductID, &r.Author, &r.Rating, &r.Content, &r.CreatedAt); err != nil {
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

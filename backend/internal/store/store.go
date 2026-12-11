package store

import (
	"context"

	"database/sql"

	"errors"
	"fmt"
	"log"

	"strings"
	"sync"
	"time"

	_ "github.com/go-sql-driver/mysql"
	"github.com/redis/go-redis/v9"
)

var (
	ErrNotFound = errors.New("没有找到")
	ErrStock    = errors.New("库存不够")
	ErrInvalid  = errors.New("请把内容填完整")
)

const catalogCacheKey = "velnora:catalog:v2"

var categoryLabels = map[string]string{
	"scent":     "香品与艾草",
	"tea":       "茶叶与饮品",
	"tableware": "茶器与香具",
	"textile":   "家居布艺",
}

type Shop struct {
	Name           string `json:"name"`
	Place          string `json:"place"`
	Address        string `json:"address"`
	Hours          string `json:"hours"`
	ShipNote       string `json:"shipNote"`
	SeoTitle       string `json:"seoTitle,omitempty"`
	SeoDescription string `json:"seoDescription,omitempty"`
	SeoKeywords    string `json:"seoKeywords,omitempty"`
	SiteURL        string `json:"siteUrl,omitempty"`
}

type Week struct {
	Values []int  `json:"values"`
	Unit   string `json:"unit"`
}

type Product struct {
	ID               string   `json:"id"`
	Name             string   `json:"name"`
	Category         string   `json:"category"`
	CategoryLabel    string   `json:"categoryLabel"`
	Price            int      `json:"price"`
	Unit             string   `json:"unit"`
	Series           string   `json:"series"`
	Summary          string   `json:"summary"`
	Note             string   `json:"note"`
	Spec             string   `json:"spec"`
	Origin           string   `json:"origin"`
	Scent            string   `json:"scent,omitempty"`
	Stock            int      `json:"stock"`
	Burn             string   `json:"burn,omitempty"`
	Featured         bool     `json:"featured,omitempty"`
	PairsWith        string   `json:"pairsWith,omitempty"`
	Image            string   `json:"image,omitempty"`
	Images           []string `json:"images,omitempty"`
	NameEn           string   `json:"nameEn,omitempty"`
	SummaryEn        string   `json:"summaryEn,omitempty"`
	NoteEn           string   `json:"noteEn,omitempty"`
	SeriesEn         string   `json:"seriesEn,omitempty"`
	NameVi           string   `json:"nameVi,omitempty"`
	SummaryVi        string   `json:"summaryVi,omitempty"`
	NoteVi           string   `json:"noteVi,omitempty"`
	SeriesVi         string   `json:"seriesVi,omitempty"`
	SeoTitle         string   `json:"seoTitle,omitempty"`
	SeoDescription   string   `json:"seoDescription,omitempty"`
	SeoKeywords      string   `json:"seoKeywords,omitempty"`
	SeoTitleEn       string   `json:"seoTitleEn,omitempty"`
	SeoDescriptionEn string   `json:"seoDescriptionEn,omitempty"`
	SeoKeywordsEn    string   `json:"seoKeywordsEn,omitempty"`
	SeoTitleVi       string   `json:"seoTitleVi,omitempty"`
	SeoDescriptionVi string   `json:"seoDescriptionVi,omitempty"`
	SeoKeywordsVi    string   `json:"seoKeywordsVi,omitempty"`
}

type Catalog struct {
	Shop     Shop      `json:"shop"`
	Week     Week      `json:"week"`
	Products []Product `json:"products"`
}

type Contact struct {
	Name    string `json:"name"`
	Phone   string `json:"phone"`
	Address string `json:"address"`
	Note    string `json:"note,omitempty"`
}

type OrderItem struct {
	ProductID string `json:"productId"`
	Name      string `json:"name"`
	Price     int    `json:"price"`
	Qty       int    `json:"qty"`
	Unit      string `json:"unit"`
}

type Order struct {
	ID        string      `json:"id"`
	CreatedAt string      `json:"createdAt"`
	Status    string      `json:"status"`
	Items     []OrderItem `json:"items"`
	Total     int         `json:"total"`
	Contact   Contact     `json:"contact"`
	UserID    int64       `json:"-"`
}

type ItemIn struct {
	ProductID string `json:"productId"`
	Qty       int    `json:"qty"`
}

type Config struct {
	MySQLDSN      string
	RedisAddr     string
	RedisPassword string
	RedisDB       int
}

type Store struct {
	db    *sql.DB
	redis *redis.Client

	mu      sync.Mutex
	catalog Catalog
	orders  []Order
}

func Open(cfg Config) (*Store, error) {
	if strings.TrimSpace(cfg.MySQLDSN) == "" {
		return nil, errors.New("MYSQL_DSN is required; refusing to start with volatile in-memory data")
	}
	s := &Store{
		catalog: defaultCatalog(),
		orders:  []Order{},
	}

	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()

	db, err := sql.Open("mysql", cfg.MySQLDSN)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(20)
	db.SetMaxIdleConns(5)
	db.SetConnMaxLifetime(30 * time.Minute)
	if err := db.PingContext(ctx); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("connect to MySQL: %w", err)
	}
	s.db = db

	if strings.TrimSpace(cfg.RedisAddr) != "" {
		rdb := redis.NewClient(&redis.Options{
			Addr:     cfg.RedisAddr,
			Password: cfg.RedisPassword,
			DB:       cfg.RedisDB,
		})
		if pingErr := rdb.Ping(ctx).Err(); pingErr != nil {
			log.Printf("redis unavailable (%v), continuing without cache", pingErr)
			_ = rdb.Close()
		} else {
			s.redis = rdb
		}
	}

	if s.db != nil {
		if err := s.ensureSchema(ctx); err != nil {
			_ = s.Close()
			return nil, err
		}
	}
	if err := s.ensureAdminSchema(ctx); err != nil {
		_ = s.Close()
		return nil, err
	}
	if err := s.ensureCustomerSchema(ctx); err != nil {
		_ = s.Close()
		return nil, err
	}
	if err := s.ensureReviewSchema(ctx); err != nil {
		_ = s.Close()
		return nil, err
	}
	return s, nil
}

func (s *Store) Close() error {
	if s.redis != nil {
		_ = s.redis.Close()
	}
	if s.db != nil {
		return s.db.Close()
	}
	return nil
}

func (s *Store) ensureSchema(ctx context.Context) error {
	stmts := []string{
		`CREATE TABLE IF NOT EXISTS shop_settings (
			id TINYINT PRIMARY KEY,
			name VARCHAR(64) NOT NULL,
			place VARCHAR(64) NOT NULL,
			address VARCHAR(255) NOT NULL,
			hours VARCHAR(128) NOT NULL,
			ship_note VARCHAR(255) NOT NULL,
			week_values JSON NOT NULL,
			week_unit VARCHAR(16) NOT NULL
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
		`CREATE TABLE IF NOT EXISTS products (
			id VARCHAR(40) PRIMARY KEY,
			name VARCHAR(128) NOT NULL,
			category VARCHAR(32) NOT NULL,
			category_label VARCHAR(32) NOT NULL,
			price INT NOT NULL,
			unit VARCHAR(16) NOT NULL,
			series VARCHAR(64) NOT NULL DEFAULT '',
			summary VARCHAR(255) NOT NULL DEFAULT '',
			note VARCHAR(255) NOT NULL DEFAULT '',
			spec VARCHAR(128) NOT NULL DEFAULT '',
			origin VARCHAR(64) NOT NULL DEFAULT '',
			scent VARCHAR(128) NOT NULL DEFAULT '',
			stock INT NOT NULL DEFAULT 0,
			burn VARCHAR(64) NOT NULL DEFAULT '',
			featured TINYINT(1) NOT NULL DEFAULT 0,
			pairs_with VARCHAR(40) NOT NULL DEFAULT '',
			image VARCHAR(512) NOT NULL DEFAULT '',
			created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
		`CREATE TABLE IF NOT EXISTS orders (
			id VARCHAR(32) PRIMARY KEY,
			created_at DATETIME NOT NULL,
			status VARCHAR(16) NOT NULL,
			total INT NOT NULL,
			contact_name VARCHAR(64) NOT NULL,
			contact_phone VARCHAR(32) NOT NULL,
			contact_address VARCHAR(255) NOT NULL,
			contact_note VARCHAR(255) NOT NULL DEFAULT ''
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
		`CREATE TABLE IF NOT EXISTS order_items (
			id BIGINT AUTO_INCREMENT PRIMARY KEY,
			order_id VARCHAR(32) NOT NULL,
			product_id VARCHAR(40) NOT NULL,
			name VARCHAR(128) NOT NULL,
			price INT NOT NULL,
			qty INT NOT NULL,
			unit VARCHAR(16) NOT NULL,
			INDEX idx_order_items_order_id (order_id),
			CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
	}
	for _, stmt := range stmts {
		if _, err := s.db.ExecContext(ctx, stmt); err != nil {
			return err
		}
	}
	if err := s.ensureProductColumns(ctx); err != nil {
		return err
	}
	if err := s.migrateCategoryKeys(ctx); err != nil {
		return err
	}
	if err := s.ensureSupportSchema(ctx); err != nil {
		return err
	}
	return s.ensureOrderUserColumn(ctx)
}

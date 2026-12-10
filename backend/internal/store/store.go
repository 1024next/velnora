package store

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"strconv"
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
	AdminUsername string
	AdminPassword string
}

type Store struct {
	db    *sql.DB
	redis *redis.Client

	mu      sync.Mutex
	catalog Catalog
	orders  []Order
}

func (s *Store) ProductSales() map[string]int {
	out := map[string]int{}
	if s.db == nil {
		return out
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT oi.product_id, COALESCE(SUM(oi.qty), 0) FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status IN ('shipped','done') GROUP BY oi.product_id`)
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var id string
		var n int
		if rows.Scan(&id, &n) == nil {
			out[id] = n
		}
	}
	return out
}

func (s *Store) ProductRatings() map[string]float64 {
	out := map[string]float64{}
	if s.db == nil {
		return out
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT product_id, AVG(rating) FROM product_reviews GROUP BY product_id`)
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var id string
		var rating float64
		if rows.Scan(&id, &rating) == nil {
			out[id] = rating
		}
	}
	return out
}

func defaultCatalog() Catalog {
	return Catalog{
		Shop: Shop{
			Name:           "Velnora",
			Place:          "杭州",
			Address:        "西湖区天目山路 188 号",
			Hours:          "周二至周日 11:00–19:00",
			ShipNote:       "16:00 前下单，明日寄出",
			SeoTitle:       "Velnora — 香品与艾草、茶叶与饮品、茶器与香具、家居布艺生活馆",
			SeoDescription: "Velnora 甄选香品与艾草、茶叶与饮品、茶器与香具、家居布艺好物，支持全球直邮与多币种结算。",
			SeoKeywords:    "Velnora, 香氛, 茶叶, 手作器物, 家居, fragrance, tea, home goods",
			SiteURL:        "https://velnorashop.duckdns.org",
		},
		Week: Week{
			Values: []int{2, 4, 5, 4, 6, 3, 2},
			Unit:   "件",
		},
		Products: seedProducts(),
	}
}

func Open(cfg Config) (*Store, error) {
	s := &Store{
		catalog: defaultCatalog(),
		orders:  []Order{},
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if strings.TrimSpace(cfg.MySQLDSN) != "" {
		if db, err := sql.Open("mysql", cfg.MySQLDSN); err == nil {
			db.SetMaxOpenConns(20)
			db.SetMaxIdleConns(5)
			db.SetConnMaxLifetime(30 * time.Minute)
			if pingErr := db.PingContext(ctx); pingErr == nil {
				s.db = db
			} else {
				_ = db.Close()
				log.Printf("mysql unavailable (%v), running in local memory fallback mode", pingErr)
			}
		}
	}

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
		if err := s.seedIfEmpty(ctx); err != nil {
			_ = s.Close()
			return nil, err
		}
		if err := s.seedDemoProductsIfMissing(ctx); err != nil {
			_ = s.Close()
			return nil, err
		}
	}
	if err := s.ensureAdminSchemaAndSeed(ctx, cfg.AdminUsername, cfg.AdminPassword); err != nil {
		_ = s.Close()
		return nil, err
	}
	if err := s.ensureCustomerSchemaAndSeed(ctx); err != nil {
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

func (s *Store) seedIfEmpty(ctx context.Context) error {
	seed := defaultCatalog()
	var shopCount int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM shop_settings`).Scan(&shopCount); err != nil {
		return err
	}
	if shopCount == 0 {
		weekJSON, _ := json.Marshal(seed.Week.Values)
		_, err := s.db.ExecContext(
			ctx,
			`INSERT INTO shop_settings (id, name, place, address, hours, ship_note, seo_title, seo_description, seo_keywords, site_url, week_values, week_unit)
			 VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			seed.Shop.Name, seed.Shop.Place, seed.Shop.Address, seed.Shop.Hours, seed.Shop.ShipNote,
			seed.Shop.SeoTitle, seed.Shop.SeoDescription, seed.Shop.SeoKeywords, seed.Shop.SiteURL,
			string(weekJSON), seed.Week.Unit,
		)
		if err != nil {
			return err
		}
	}

	var productCount int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM products`).Scan(&productCount); err != nil {
		return err
	}
	if productCount > 0 {
		return nil
	}

	for _, p := range seed.Products {
		imagesJSON, _ := json.Marshal(p.Images)
		_, err := s.db.ExecContext(
			ctx,
			`INSERT INTO products (id, name, category, category_label, price, unit, series, summary, note, spec, origin, scent, stock, burn, featured, pairs_with, image, images, name_en, series_en, summary_en, note_en, name_vi, series_vi, summary_vi, note_vi, seo_title, seo_description, seo_keywords, seo_title_en, seo_description_en, seo_keywords_en)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			p.ID, p.Name, p.Category, p.CategoryLabel, p.Price, p.Unit, p.Series, p.Summary, p.Note, p.Spec, p.Origin, p.Scent, p.Stock, p.Burn, p.Featured, p.PairsWith, p.Image, string(imagesJSON), p.NameEn, p.SeriesEn, p.SummaryEn, p.NoteEn, p.NameVi, p.SeriesVi, p.SummaryVi, p.NoteVi, p.SeoTitle, p.SeoDescription, p.SeoKeywords, p.SeoTitleEn, p.SeoDescriptionEn, p.SeoKeywordsEn,
		)
		if err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) seedDemoProductsIfMissing(ctx context.Context) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	for _, p := range seedDemoProductsFromCatalog() {
		imagesJSON, _ := json.Marshal(p.Images)
		_, err := tx.ExecContext(ctx,
			`INSERT IGNORE INTO products (id, name, category, category_label, price, unit, series, summary, note, spec, origin, scent, stock, burn, featured, pairs_with, image, images, name_en, series_en, summary_en, note_en, name_vi, series_vi, summary_vi, note_vi, seo_title, seo_description, seo_keywords, seo_title_en, seo_description_en, seo_keywords_en)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			p.ID, p.Name, p.Category, p.CategoryLabel, p.Price, p.Unit, p.Series, p.Summary, p.Note, p.Spec, p.Origin, p.Scent,
			p.Stock, p.Burn, p.Featured, p.PairsWith, p.Image, string(imagesJSON), p.NameEn, p.SeriesEn, p.SummaryEn, p.NoteEn,
			p.NameVi, p.SeriesVi, p.SummaryVi, p.NoteVi, p.SeoTitle, p.SeoDescription, p.SeoKeywords, p.SeoTitleEn, p.SeoDescriptionEn, p.SeoKeywordsEn)
		if err != nil {
			return err
		}
	}
	return tx.Commit()
}

func seedDemoProductsFromCatalog() []Product {
	all := defaultCatalog().Products
	demo := make([]Product, 0, 1000)
	for _, p := range all {
		if strings.HasPrefix(p.ID, "demo-") {
			demo = append(demo, p)
		}
	}
	return demo
}

func (s *Store) invalidateCatalog(ctx context.Context) {
	if s.redis != nil {
		_ = s.redis.Del(ctx, catalogCacheKey).Err()
	}
}

func (s *Store) Catalog() Catalog {
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		return clone(s.catalog)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	if s.redis != nil {
		if cached, err := s.redis.Get(ctx, catalogCacheKey).Bytes(); err == nil {
			var catalog Catalog
			if json.Unmarshal(cached, &catalog) == nil {
				return catalog
			}
		}
	}

	catalog := Catalog{Products: []Product{}}
	var weekRaw []byte
	err := s.db.QueryRowContext(
		ctx,
		`SELECT name, place, address, hours, ship_note, IFNULL(seo_title, ''), IFNULL(seo_description, ''), IFNULL(seo_keywords, ''), IFNULL(site_url, ''), week_values, week_unit FROM shop_settings WHERE id = 1`,
	).Scan(
		&catalog.Shop.Name,
		&catalog.Shop.Place,
		&catalog.Shop.Address,
		&catalog.Shop.Hours,
		&catalog.Shop.ShipNote,
		&catalog.Shop.SeoTitle,
		&catalog.Shop.SeoDescription,
		&catalog.Shop.SeoKeywords,
		&catalog.Shop.SiteURL,
		&weekRaw,
		&catalog.Week.Unit,
	)
	if err == nil {
		_ = json.Unmarshal(weekRaw, &catalog.Week.Values)
	}

	rows, err := s.db.QueryContext(
		ctx,
		`SELECT id, name, category, category_label, price, unit, series, summary, note, spec, origin, scent, stock, burn, featured, pairs_with, image, IFNULL(images, ''), IFNULL(name_en, ''), IFNULL(series_en, ''), IFNULL(summary_en, ''), IFNULL(note_en, ''), IFNULL(name_vi, ''), IFNULL(series_vi, ''), IFNULL(summary_vi, ''), IFNULL(note_vi, ''), IFNULL(seo_title, ''), IFNULL(seo_description, ''), IFNULL(seo_keywords, ''), IFNULL(seo_title_en, ''), IFNULL(seo_description_en, ''), IFNULL(seo_keywords_en, '')
		 FROM products ORDER BY featured DESC, created_at ASC`,
	)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var p Product
			var imagesRaw string
			if scanErr := rows.Scan(
				&p.ID, &p.Name, &p.Category, &p.CategoryLabel, &p.Price, &p.Unit,
				&p.Series, &p.Summary, &p.Note, &p.Spec, &p.Origin, &p.Scent,
				&p.Stock, &p.Burn, &p.Featured, &p.PairsWith, &p.Image,
				&imagesRaw, &p.NameEn, &p.SeriesEn, &p.SummaryEn, &p.NoteEn, &p.NameVi, &p.SeriesVi, &p.SummaryVi, &p.NoteVi,
				&p.SeoTitle, &p.SeoDescription, &p.SeoKeywords,
				&p.SeoTitleEn, &p.SeoDescriptionEn, &p.SeoKeywordsEn,
			); scanErr == nil {
				if imagesRaw != "" {
					_ = json.Unmarshal([]byte(imagesRaw), &p.Images)
				}
				if len(p.Images) == 0 && p.Image != "" {
					p.Images = []string{p.Image}
				}
				catalog.Products = append(catalog.Products, p)
			}
		}
	}

	if s.redis != nil {
		if encoded, err := json.Marshal(catalog); err == nil {
			_ = s.redis.Set(ctx, catalogCacheKey, encoded, 5*time.Minute).Err()
		}
	}
	return catalog
}

func (s *Store) Product(id string) (Product, error) {
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for _, p := range s.catalog.Products {
			if p.ID == id {
				return p, nil
			}
		}
		return Product{}, ErrNotFound
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	var p Product
	var imagesRaw string
	err := s.db.QueryRowContext(
		ctx,
		`SELECT id, name, category, category_label, price, unit, series, summary, note, spec, origin, scent, stock, burn, featured, pairs_with, image, IFNULL(images, ''), IFNULL(name_en, ''), IFNULL(series_en, ''), IFNULL(summary_en, ''), IFNULL(note_en, ''), IFNULL(name_vi, ''), IFNULL(series_vi, ''), IFNULL(summary_vi, ''), IFNULL(note_vi, ''), IFNULL(seo_title, ''), IFNULL(seo_description, ''), IFNULL(seo_keywords, ''), IFNULL(seo_title_en, ''), IFNULL(seo_description_en, ''), IFNULL(seo_keywords_en, '')
		 FROM products WHERE id = ?`,
		id,
	).Scan(
		&p.ID, &p.Name, &p.Category, &p.CategoryLabel, &p.Price, &p.Unit,
		&p.Series, &p.Summary, &p.Note, &p.Spec, &p.Origin, &p.Scent,
		&p.Stock, &p.Burn, &p.Featured, &p.PairsWith, &p.Image,
		&imagesRaw, &p.NameEn, &p.SeriesEn, &p.SummaryEn, &p.NoteEn, &p.NameVi, &p.SeriesVi, &p.SummaryVi, &p.NoteVi,
		&p.SeoTitle, &p.SeoDescription, &p.SeoKeywords,
		&p.SeoTitleEn, &p.SeoDescriptionEn, &p.SeoKeywordsEn,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return Product{}, ErrNotFound
	}
	if err == nil {
		if imagesRaw != "" {
			_ = json.Unmarshal([]byte(imagesRaw), &p.Images)
		}
		if len(p.Images) == 0 && p.Image != "" {
			p.Images = []string{p.Image}
		}
	}
	return p, err
}

func (s *Store) Orders() []Order {
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		out := make([]Order, 0, len(s.orders))
		for i := len(s.orders) - 1; i >= 0; i-- {
			out = append(out, s.orders[i])
		}
		return out
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(
		ctx,
		`SELECT id, created_at, status, total, contact_name, contact_phone, contact_address, contact_note, IFNULL(user_id, 0)
		 FROM orders ORDER BY created_at DESC`,
	)
	if err != nil {
		return []Order{}
	}
	defer rows.Close()

	out := []Order{}
	for rows.Next() {
		var o Order
		var createdAt time.Time
		if scanErr := rows.Scan(
			&o.ID, &createdAt, &o.Status, &o.Total,
			&o.Contact.Name, &o.Contact.Phone, &o.Contact.Address, &o.Contact.Note, &o.UserID,
		); scanErr != nil {
			continue
		}
		o.CreatedAt = createdAt.Format(time.RFC3339)
		o.Items = s.loadOrderItems(ctx, o.ID)
		out = append(out, o)
	}
	return out
}

func (s *Store) Order(id string) (Order, error) {
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for _, o := range s.orders {
			if o.ID == id {
				return o, nil
			}
		}
		return Order{}, ErrNotFound
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	var o Order
	var createdAt time.Time
	err := s.db.QueryRowContext(
		ctx,
		`SELECT id, created_at, status, total, contact_name, contact_phone, contact_address, contact_note, IFNULL(user_id, 0)
		 FROM orders WHERE id = ?`,
		id,
	).Scan(
		&o.ID, &createdAt, &o.Status, &o.Total,
		&o.Contact.Name, &o.Contact.Phone, &o.Contact.Address, &o.Contact.Note, &o.UserID,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return Order{}, ErrNotFound
	}
	if err != nil {
		return Order{}, err
	}
	o.CreatedAt = createdAt.Format(time.RFC3339)
	o.Items = s.loadOrderItems(ctx, o.ID)
	return o, nil
}

func (s *Store) loadOrderItems(ctx context.Context, orderID string) []OrderItem {
	rows, err := s.db.QueryContext(
		ctx,
		`SELECT product_id, name, price, qty, unit FROM order_items WHERE order_id = ? ORDER BY id ASC`,
		orderID,
	)
	if err != nil {
		return []OrderItem{}
	}
	defer rows.Close()
	items := []OrderItem{}
	for rows.Next() {
		var item OrderItem
		if scanErr := rows.Scan(&item.ProductID, &item.Name, &item.Price, &item.Qty, &item.Unit); scanErr == nil {
			items = append(items, item)
		}
	}
	return items
}

func (s *Store) CreateOrder(items []ItemIn, contact Contact, userID int64) (Order, error) {
	if strings.TrimSpace(contact.Name) == "" || strings.TrimSpace(contact.Address) == "" || digits(contact.Phone) < 6 {
		return Order{}, ErrInvalid
	}
	if len(items) == 0 {
		return Order{}, errors.New("口袋是空的")
	}

	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		prev := clone(s.catalog)
		order := Order{
			ID:        newID("VN", true),
			UserID:    userID,
			CreatedAt: time.Now().Format(time.RFC3339),
			Status:    "pending",
			Contact: Contact{
				Name:    strings.TrimSpace(contact.Name),
				Phone:   strings.TrimSpace(contact.Phone),
				Address: strings.TrimSpace(contact.Address),
				Note:    strings.TrimSpace(contact.Note),
			},
		}
		for _, item := range items {
			if item.Qty < 1 || item.Qty > 99 {
				s.catalog = prev
				return Order{}, ErrInvalid
			}
			idx := -1
			for i := range s.catalog.Products {
				if s.catalog.Products[i].ID == item.ProductID {
					idx = i
					break
				}
			}
			if idx < 0 {
				s.catalog = prev
				return Order{}, errors.New("有一件已经下架")
			}
			p := &s.catalog.Products[idx]
			if p.Stock < item.Qty {
				s.catalog = prev
				return Order{}, ErrStock
			}
			p.Stock -= item.Qty
			order.Items = append(order.Items, OrderItem{
				ProductID: p.ID,
				Name:      p.Name,
				Price:     p.Price,
				Qty:       item.Qty,
				Unit:      p.Unit,
			})
			order.Total += p.Price * item.Qty
		}
		s.orders = append(s.orders, order)
		return order, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return Order{}, err
	}
	defer func() { _ = tx.Rollback() }()

	now := time.Now().UTC()
	order := Order{
		ID:        newID("VN", true),
		UserID:    userID,
		CreatedAt: now.Format(time.RFC3339),
		Status:    "pending",
		Contact: Contact{
			Name:    strings.TrimSpace(contact.Name),
			Phone:   strings.TrimSpace(contact.Phone),
			Address: strings.TrimSpace(contact.Address),
			Note:    strings.TrimSpace(contact.Note),
		},
	}

	for _, item := range items {
		if item.Qty < 1 || item.Qty > 99 {
			return Order{}, ErrInvalid
		}
		var name, unit string
		var price, stock int
		err := tx.QueryRowContext(
			ctx,
			`SELECT name, price, unit, stock FROM products WHERE id = ? FOR UPDATE`,
			item.ProductID,
		).Scan(&name, &price, &unit, &stock)
		if errors.Is(err, sql.ErrNoRows) {
			return Order{}, errors.New("有一件已经下架")
		}
		if err != nil {
			return Order{}, err
		}
		if stock < item.Qty {
			return Order{}, ErrStock
		}
		if _, err := tx.ExecContext(ctx, `UPDATE products SET stock = stock - ? WHERE id = ?`, item.Qty, item.ProductID); err != nil {
			return Order{}, err
		}
		order.Items = append(order.Items, OrderItem{
			ProductID: item.ProductID,
			Name:      name,
			Price:     price,
			Qty:       item.Qty,
			Unit:      unit,
		})
		order.Total += price * item.Qty
	}

	if _, err := tx.ExecContext(
		ctx,
		`INSERT INTO orders (id, created_at, status, total, contact_name, contact_phone, contact_address, contact_note, user_id)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		order.ID, now, order.Status, order.Total,
		order.Contact.Name, order.Contact.Phone, order.Contact.Address, order.Contact.Note, nullableUserID(userID),
	); err != nil {
		return Order{}, err
	}

	for _, item := range order.Items {
		if _, err := tx.ExecContext(
			ctx,
			`INSERT INTO order_items (order_id, product_id, name, price, qty, unit) VALUES (?, ?, ?, ?, ?, ?)`,
			order.ID, item.ProductID, item.Name, item.Price, item.Qty, item.Unit,
		); err != nil {
			return Order{}, err
		}
	}

	if err := tx.Commit(); err != nil {
		return Order{}, err
	}
	s.invalidateCatalog(ctx)
	return order, nil
}

func (s *Store) SaveProduct(id string, product Product, creating bool) (Product, error) {
	label, ok := categoryLabels[product.Category]
	if !ok || strings.TrimSpace(product.Name) == "" || product.Price < 0 || product.Stock < 0 {
		return Product{}, ErrInvalid
	}
	product.Name = strings.TrimSpace(product.Name)
	product.SeoTitle = strings.TrimSpace(product.SeoTitle)
	product.SeoDescription = strings.TrimSpace(product.SeoDescription)
	product.SeoKeywords = strings.TrimSpace(product.SeoKeywords)
	product.SeoTitleEn = strings.TrimSpace(product.SeoTitleEn)
	product.SeoDescriptionEn = strings.TrimSpace(product.SeoDescriptionEn)
	product.SeoKeywordsEn = strings.TrimSpace(product.SeoKeywordsEn)
	product.CategoryLabel = label
	if strings.TrimSpace(product.Unit) == "" {
		product.Unit = "件"
	}
	// Keep Image (cover) and Images (gallery) strictly in sync.
	cleanImages := make([]string, 0, len(product.Images)+1)
	seen := map[string]bool{}
	addImg := func(u string) {
		u = strings.TrimSpace(u)
		if u != "" && !seen[u] {
			seen[u] = true
			cleanImages = append(cleanImages, u)
		}
	}
	addImg(product.Image)
	for _, u := range product.Images {
		addImg(u)
	}
	if len(cleanImages) > 0 {
		product.Image = cleanImages[0]
		product.Images = cleanImages
	} else {
		product.Image = ""
		product.Images = nil
	}

	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		if creating {
			if strings.TrimSpace(id) == "" || id == "new" {
				maxNum := 1000
				for _, p := range s.catalog.Products {
					if n, err := strconv.Atoi(p.ID); err == nil && n > maxNum {
						maxNum = n
					}
				}
				product.ID = strconv.Itoa(maxNum + 1)
			} else {
				product.ID = strings.TrimSpace(id)
			}
			if !validID(product.ID) {
				return Product{}, errors.New("编号不可用")
			}
			for _, p := range s.catalog.Products {
				if p.ID == product.ID {
					return Product{}, errors.New("编号不可用")
				}
			}
			if product.Featured {
				featuredCount := 0
				for i := range s.catalog.Products {
					if s.catalog.Products[i].Featured {
						featuredCount++
					}
				}
				if featuredCount >= 5 {
					return Product{}, errors.New("首页主推最多选择 5 件商品")
				}
			}
			s.catalog.Products = append(s.catalog.Products, product)
			return product, nil
		}
		idx := -1
		for i := range s.catalog.Products {
			if s.catalog.Products[i].ID == id {
				idx = i
				break
			}
		}
		if idx < 0 {
			return Product{}, ErrNotFound
		}
		product.ID = id
		if product.Featured {
			featuredCount := 0
			for i := range s.catalog.Products {
				if s.catalog.Products[i].ID != id && s.catalog.Products[i].Featured {
					featuredCount++
				}
			}
			if featuredCount >= 5 {
				return Product{}, errors.New("首页主推最多选择 5 件商品")
			}
		}
		s.catalog.Products[idx] = product
		return product, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return Product{}, err
	}
	defer func() { _ = tx.Rollback() }()

	if product.Featured {
		var featuredCount int
		var countErr error
		if creating {
			countErr = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM products WHERE featured = 1`).Scan(&featuredCount)
		} else {
			countErr = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM products WHERE featured = 1 AND id <> ?`, id).Scan(&featuredCount)
		}
		if countErr != nil {
			return Product{}, countErr
		}
		if featuredCount >= 5 {
			return Product{}, errors.New("首页主推最多选择 5 件商品")
		}
	}

	imagesJSON, _ := json.Marshal(product.Images)
	if creating {
		if strings.TrimSpace(id) == "" || id == "new" {
			var maxNum int
			_ = tx.QueryRowContext(ctx, `SELECT IFNULL(MAX(CAST(id AS UNSIGNED)), 1000) FROM products WHERE id REGEXP '^[0-9]+$'`).Scan(&maxNum)
			if maxNum < 1000 {
				maxNum = 1000
			}
			product.ID = strconv.Itoa(maxNum + 1)
		} else {
			product.ID = strings.TrimSpace(id)
		}
		if !validID(product.ID) {
			return Product{}, errors.New("编号不可用")
		}
		var exists int
		if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM products WHERE id = ?`, product.ID).Scan(&exists); err != nil {
			return Product{}, err
		}
		if exists > 0 {
			return Product{}, errors.New("编号不可用")
		}
		_, err := tx.ExecContext(
			ctx,
			`INSERT INTO products (id, name, category, category_label, price, unit, series, summary, note, spec, origin, scent, stock, burn, featured, pairs_with, image, images, name_en, series_en, summary_en, note_en, name_vi, series_vi, summary_vi, note_vi, seo_title, seo_description, seo_keywords, seo_title_en, seo_description_en, seo_keywords_en)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			product.ID, product.Name, product.Category, product.CategoryLabel, product.Price, product.Unit,
			product.Series, product.Summary, product.Note, product.Spec, product.Origin, product.Scent,
			product.Stock, product.Burn, product.Featured, product.PairsWith, product.Image,
			string(imagesJSON), product.NameEn, product.SeriesEn, product.SummaryEn, product.NoteEn, product.NameVi, product.SeriesVi, product.SummaryVi, product.NoteVi,
			product.SeoTitle, product.SeoDescription, product.SeoKeywords,
			product.SeoTitleEn, product.SeoDescriptionEn, product.SeoKeywordsEn,
		)
		if err != nil {
			return Product{}, err
		}
	} else {
		product.ID = id
		res, err := tx.ExecContext(
			ctx,
			`UPDATE products
			 SET name=?, category=?, category_label=?, price=?, unit=?, series=?, summary=?, note=?, spec=?, origin=?, scent=?, stock=?, burn=?, featured=?, pairs_with=?, image=?, images=?, name_en=?, series_en=?, summary_en=?, note_en=?, name_vi=?, series_vi=?, summary_vi=?, note_vi=?, seo_title=?, seo_description=?, seo_keywords=?, seo_title_en=?, seo_description_en=?, seo_keywords_en=?
			 WHERE id=?`,
			product.Name, product.Category, product.CategoryLabel, product.Price, product.Unit,
			product.Series, product.Summary, product.Note, product.Spec, product.Origin, product.Scent,
			product.Stock, product.Burn, product.Featured, product.PairsWith, product.Image,
			string(imagesJSON), product.NameEn, product.SeriesEn, product.SummaryEn, product.NoteEn, product.NameVi, product.SeriesVi, product.SummaryVi, product.NoteVi,
			product.SeoTitle, product.SeoDescription, product.SeoKeywords,
			product.SeoTitleEn, product.SeoDescriptionEn, product.SeoKeywordsEn,
			product.ID,
		)
		if err != nil {
			return Product{}, err
		}
		affected, _ := res.RowsAffected()
		if affected == 0 {
			var exists int
			_ = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM products WHERE id = ?`, product.ID).Scan(&exists)
			if exists == 0 {
				return Product{}, ErrNotFound
			}
		}
	}

	if err := tx.Commit(); err != nil {
		return Product{}, err
	}
	s.invalidateCatalog(ctx)
	return product, nil
}

func (s *Store) UpdateShop(shop Shop) (Shop, error) {
	if strings.TrimSpace(shop.Name) == "" || strings.TrimSpace(shop.Place) == "" {
		return Shop{}, ErrInvalid
	}
	shop.Name = strings.TrimSpace(shop.Name)
	shop.Place = strings.TrimSpace(shop.Place)
	shop.Address = strings.TrimSpace(shop.Address)
	shop.Hours = strings.TrimSpace(shop.Hours)
	shop.ShipNote = strings.TrimSpace(shop.ShipNote)
	shop.SeoTitle = strings.TrimSpace(shop.SeoTitle)
	shop.SeoDescription = strings.TrimSpace(shop.SeoDescription)
	shop.SeoKeywords = strings.TrimSpace(shop.SeoKeywords)
	shop.SiteURL = strings.TrimRight(strings.TrimSpace(shop.SiteURL), "/")

	if s.db == nil {
		s.mu.Lock()
		s.catalog.Shop = shop
		s.mu.Unlock()
		return shop, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	_, err := s.db.ExecContext(
		ctx,
		`UPDATE shop_settings SET name=?, place=?, address=?, hours=?, ship_note=?, seo_title=?, seo_description=?, seo_keywords=?, site_url=? WHERE id = 1`,
		shop.Name, shop.Place, shop.Address, shop.Hours, shop.ShipNote,
		shop.SeoTitle, shop.SeoDescription, shop.SeoKeywords, shop.SiteURL,
	)
	if err != nil {
		return Shop{}, err
	}
	s.invalidateCatalog(ctx)
	return shop, nil
}

func (s *Store) DeleteProduct(id string) error {
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for i := range s.catalog.Products {
			if s.catalog.Products[i].ID == id {
				s.catalog.Products = append(s.catalog.Products[:i], s.catalog.Products[i+1:]...)
				return nil
			}
		}
		return ErrNotFound
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(ctx, `DELETE FROM products WHERE id = ?`, id)
	if err != nil {
		return err
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	s.invalidateCatalog(ctx)
	return nil
}

func (s *Store) UpdateStatus(id, status string) (Order, error) {
	if status != "pending" && status != "shipped" && status != "done" {
		return Order{}, ErrInvalid
	}
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for i := range s.orders {
			if s.orders[i].ID == id {
				s.orders[i].Status = status
				return s.orders[i], nil
			}
		}
		return Order{}, ErrNotFound
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	res, err := s.db.ExecContext(ctx, `UPDATE orders SET status = ? WHERE id = ?`, status, id)
	if err != nil {
		return Order{}, err
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return Order{}, ErrNotFound
	}
	return s.Order(id)
}

func clone[T any](value T) T {
	data, err := json.Marshal(value)
	if err != nil {
		var zero T
		return zero
	}
	var out T
	if err := json.Unmarshal(data, &out); err != nil {
		var zero T
		return zero
	}
	return out
}

func newID(prefix string, upper bool) string {
	buf := make([]byte, 3)
	_, _ = rand.Read(buf)
	encoded := hex.EncodeToString(buf)
	if upper {
		encoded = strings.ToUpper(encoded)
	}
	return prefix + "-" + encoded
}

func validID(id string) bool {
	if len(id) < 2 || len(id) > 40 {
		return false
	}
	for _, char := range id {
		if (char < 'a' || char > 'z') && (char < '0' || char > '9') && char != '-' {
			return false
		}
	}
	return true
}

func digits(value string) int {
	count := 0
	for _, char := range value {
		if char >= '0' && char <= '9' {
			count++
		}
	}
	return count
}

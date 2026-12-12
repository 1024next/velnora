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
	ErrCouponUnavailable = errors.New("优惠券不可用或已失效")
	ErrCouponMinimumSpend = errors.New("订单金额未达到优惠券使用门槛")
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
	StockReason      string   `json:"stockReason,omitempty"`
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

type InventoryMovement struct {
	ID              int64  `json:"id"`
	ProductID       string `json:"productId"`
	ProductName     string `json:"productName"`
	Delta           int    `json:"delta"`
	StockBefore     int    `json:"stockBefore"`
	StockAfter      int    `json:"stockAfter"`
	Reason          string `json:"reason"`
	ReferenceType   string `json:"referenceType,omitempty"`
	ReferenceID     string `json:"referenceId,omitempty"`
	ActorType       string `json:"actorType"`
	ActorID         int64  `json:"actorId"`
	ActorName       string `json:"actorName"`
	CreatedAt       string `json:"createdAt"`
	ProductIDFilter string `json:"-"`
}

type SentNotification struct {
	ID             string `json:"id"`
	TitleZh        string `json:"titleZh"`
	TitleEn        string `json:"titleEn"`
	TitleVi        string `json:"titleVi"`
	BodyZh         string `json:"bodyZh"`
	BodyEn         string `json:"bodyEn"`
	BodyVi         string `json:"bodyVi"`
	Link           string `json:"link"`
	RecipientCount int    `json:"recipientCount"`
	CreatedBy      string `json:"createdBy"`
	CreatedAt      string `json:"createdAt"`
}

type NotificationRecipient struct {
	ID       int64  `json:"id"`
	Nickname string `json:"nickname"`
	Phone    string `json:"phone"`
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
	ID             string      `json:"id"`
	CreatedAt      string      `json:"createdAt"`
	Status         string      `json:"status"`
	Carrier        string      `json:"carrier,omitempty"`
	TrackingNumber string      `json:"trackingNumber,omitempty"`
	CancelReason   string      `json:"cancelReason,omitempty"`
	ReturnStatus   string      `json:"returnStatus,omitempty"`
	ReturnReason   string      `json:"returnReason,omitempty"`
	Items          []OrderItem `json:"items"`
	Total          int         `json:"total"`
	DiscountAmount int        `json:"discountAmount,omitempty"`
	CouponID       int64      `json:"couponId,omitempty"`
	Contact        Contact     `json:"contact"`
	UserID         int64       `json:"-"`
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

	mu                     sync.Mutex
	catalog                Catalog
	orders                 []Order
	inventoryMovements     []InventoryMovement
	sentNotifications      []SentNotification
	notificationRecipients map[string][]NotificationRecipient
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
	if err := s.runMigrations(ctx, 1); err != nil {
		return err
	}
	if err := s.ensureProductColumns(ctx); err != nil {
		return err
	}
	if err := s.ensureFeaturedProductIndex(ctx); err != nil {
		return err
	}
	if err := s.ensureOrderUserColumn(ctx); err != nil {
		return err
	}
	if err := s.ensureOrderWorkflowSchema(ctx); err != nil {
		return err
	}
	if err := s.ensureCustomerColumns(ctx); err != nil {
		return err
	}
	if err := s.runMigrations(ctx); err != nil {
		return err
	}
	return s.ensureQueryIndexes(ctx)
}

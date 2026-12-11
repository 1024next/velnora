package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strconv"
	"strings"
	"time"
)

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
		Shop:     Shop{},
		Week:     Week{Values: []int{}, Unit: ""},
		Products: []Product{},
	}
}

func (s *Store) invalidateCatalog(ctx context.Context) {
	if s.redis != nil {
		_ = s.redis.Del(ctx, catalogCacheKey).Err()
	}
}

func (s *Store) Shop() (Shop, error) {
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		return s.catalog.Shop, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	var shop Shop
	err := s.db.QueryRowContext(
		ctx,
		`SELECT name, place, address, hours, ship_note, IFNULL(seo_title, ''), IFNULL(seo_description, ''), IFNULL(seo_keywords, ''), IFNULL(site_url, '') FROM shop_settings WHERE id = 1`,
	).Scan(
		&shop.Name,
		&shop.Place,
		&shop.Address,
		&shop.Hours,
		&shop.ShipNote,
		&shop.SeoTitle,
		&shop.SeoDescription,
		&shop.SeoKeywords,
		&shop.SiteURL,
	)
	if err != nil {
		return Shop{}, err
	}
	return shop, nil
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
		`SELECT id, name, category, category_label, price, unit, series, summary, note, spec, origin, scent, stock, burn, featured, pairs_with, image, IFNULL(images, ''), IFNULL(name_en, ''), IFNULL(series_en, ''), IFNULL(summary_en, ''), IFNULL(note_en, ''), IFNULL(name_vi, ''), IFNULL(series_vi, ''), IFNULL(summary_vi, ''), IFNULL(note_vi, ''), IFNULL(seo_title, ''), IFNULL(seo_description, ''), IFNULL(seo_keywords, ''), IFNULL(seo_title_en, ''), IFNULL(seo_description_en, ''), IFNULL(seo_keywords_en, ''), IFNULL(seo_title_vi, ''), IFNULL(seo_description_vi, ''), IFNULL(seo_keywords_vi, '')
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
				&p.SeoTitleVi, &p.SeoDescriptionVi, &p.SeoKeywordsVi,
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
		`SELECT id, name, category, category_label, price, unit, series, summary, note, spec, origin, scent, stock, burn, featured, pairs_with, image, IFNULL(images, ''), IFNULL(name_en, ''), IFNULL(series_en, ''), IFNULL(summary_en, ''), IFNULL(note_en, ''), IFNULL(name_vi, ''), IFNULL(series_vi, ''), IFNULL(summary_vi, ''), IFNULL(note_vi, ''), IFNULL(seo_title, ''), IFNULL(seo_description, ''), IFNULL(seo_keywords, ''), IFNULL(seo_title_en, ''), IFNULL(seo_description_en, ''), IFNULL(seo_keywords_en, ''), IFNULL(seo_title_vi, ''), IFNULL(seo_description_vi, ''), IFNULL(seo_keywords_vi, '')
		 FROM products WHERE id = ?`,
		id,
	).Scan(
		&p.ID, &p.Name, &p.Category, &p.CategoryLabel, &p.Price, &p.Unit,
		&p.Series, &p.Summary, &p.Note, &p.Spec, &p.Origin, &p.Scent,
		&p.Stock, &p.Burn, &p.Featured, &p.PairsWith, &p.Image,
		&imagesRaw, &p.NameEn, &p.SeriesEn, &p.SummaryEn, &p.NoteEn, &p.NameVi, &p.SeriesVi, &p.SummaryVi, &p.NoteVi,
		&p.SeoTitle, &p.SeoDescription, &p.SeoKeywords,
		&p.SeoTitleEn, &p.SeoDescriptionEn, &p.SeoKeywordsEn,
		&p.SeoTitleVi, &p.SeoDescriptionVi, &p.SeoKeywordsVi,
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
	product.SeoTitleVi = strings.TrimSpace(product.SeoTitleVi)
	product.SeoDescriptionVi = strings.TrimSpace(product.SeoDescriptionVi)
	product.SeoKeywordsVi = strings.TrimSpace(product.SeoKeywordsVi)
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
			`INSERT INTO products (id, name, category, category_label, price, unit, series, summary, note, spec, origin, scent, stock, burn, featured, pairs_with, image, images, name_en, series_en, summary_en, note_en, name_vi, series_vi, summary_vi, note_vi, seo_title, seo_description, seo_keywords, seo_title_en, seo_description_en, seo_keywords_en, seo_title_vi, seo_description_vi, seo_keywords_vi)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			product.ID, product.Name, product.Category, product.CategoryLabel, product.Price, product.Unit,
			product.Series, product.Summary, product.Note, product.Spec, product.Origin, product.Scent,
			product.Stock, product.Burn, product.Featured, product.PairsWith, product.Image,
			string(imagesJSON), product.NameEn, product.SeriesEn, product.SummaryEn, product.NoteEn, product.NameVi, product.SeriesVi, product.SummaryVi, product.NoteVi,
			product.SeoTitle, product.SeoDescription, product.SeoKeywords,
			product.SeoTitleEn, product.SeoDescriptionEn, product.SeoKeywordsEn,
			product.SeoTitleVi, product.SeoDescriptionVi, product.SeoKeywordsVi,
		)
		if err != nil {
			return Product{}, err
		}
	} else {
		product.ID = id
		res, err := tx.ExecContext(
			ctx,
			`UPDATE products
			 SET name=?, category=?, category_label=?, price=?, unit=?, series=?, summary=?, note=?, spec=?, origin=?, scent=?, stock=?, burn=?, featured=?, pairs_with=?, image=?, images=?, name_en=?, series_en=?, summary_en=?, note_en=?, name_vi=?, series_vi=?, summary_vi=?, note_vi=?, seo_title=?, seo_description=?, seo_keywords=?, seo_title_en=?, seo_description_en=?, seo_keywords_en=?, seo_title_vi=?, seo_description_vi=?, seo_keywords_vi=?
			 WHERE id=?`,
			product.Name, product.Category, product.CategoryLabel, product.Price, product.Unit,
			product.Series, product.Summary, product.Note, product.Spec, product.Origin, product.Scent,
			product.Stock, product.Burn, product.Featured, product.PairsWith, product.Image,
			string(imagesJSON), product.NameEn, product.SeriesEn, product.SummaryEn, product.NoteEn, product.NameVi, product.SeriesVi, product.SummaryVi, product.NoteVi,
			product.SeoTitle, product.SeoDescription, product.SeoKeywords,
			product.SeoTitleEn, product.SeoDescriptionEn, product.SeoKeywordsEn,
			product.SeoTitleVi, product.SeoDescriptionVi, product.SeoKeywordsVi,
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

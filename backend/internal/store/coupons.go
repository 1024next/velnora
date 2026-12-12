package store

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"time"
)

const welcomeCouponCode = "WELCOME_199_20"

type CouponCampaign struct {
	ID             int64  `json:"-"`
	ActivityID     int64  `json:"activityId"`
	Code           string `json:"code"`
	TitleZh        string `json:"titleZh"`
	TitleEn        string `json:"titleEn"`
	TitleVi        string `json:"titleVi"`
	DescriptionZh  string `json:"descriptionZh"`
	DescriptionEn  string `json:"descriptionEn"`
	DescriptionVi  string `json:"descriptionVi"`
	MinimumSpend   int    `json:"minimumSpend"`
	DiscountAmount int    `json:"discountAmount"`
	StartsAt       string `json:"startsAt"`
	EndsAt         string `json:"endsAt,omitempty"`
	Active         bool   `json:"active"`
	Claimed        bool   `json:"claimed"`
	CouponID       int64  `json:"couponId,omitempty"`
}

type UserCoupon struct {
	ID             int64  `json:"id"`
	CampaignCode   string `json:"campaignCode"`
	TitleZh        string `json:"titleZh"`
	TitleEn        string `json:"titleEn"`
	TitleVi        string `json:"titleVi"`
	MinimumSpend   int    `json:"minimumSpend"`
	DiscountAmount int    `json:"discountAmount"`
	ExpiresAt      string `json:"expiresAt,omitempty"`
	Status         string `json:"status"`
}

func (s *Store) WelcomeCoupon(userID int64) (CouponCampaign, error) {
	if s.db == nil {
		return CouponCampaign{}, ErrNotFound
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	var campaign CouponCampaign
	var startsAt time.Time
	var endsAt sql.NullTime
	var active bool
	var maxClaims sql.NullInt64
	var claimedCount int64
	err := s.db.QueryRowContext(ctx, `SELECT id, activity_id, code, title_zh, title_en, title_vi, description_zh, description_en, description_vi, minimum_spend, discount_amount, starts_at, ends_at, is_active, max_claims, claimed_count FROM coupon_campaigns WHERE code = ?`, welcomeCouponCode).Scan(
		&campaign.ID, &campaign.ActivityID, &campaign.Code, &campaign.TitleZh, &campaign.TitleEn, &campaign.TitleVi,
		&campaign.DescriptionZh, &campaign.DescriptionEn, &campaign.DescriptionVi,
		&campaign.MinimumSpend, &campaign.DiscountAmount, &startsAt, &endsAt, &active, &maxClaims, &claimedCount,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return CouponCampaign{}, ErrNotFound
	}
	if err != nil {
		return CouponCampaign{}, err
	}
	now := time.Now()
	campaign.Active = active && !startsAt.After(now) && (!endsAt.Valid || endsAt.Time.After(now)) && (!maxClaims.Valid || claimedCount < maxClaims.Int64)
	campaign.StartsAt = startsAt.Format(time.RFC3339)
	if endsAt.Valid {
		campaign.EndsAt = endsAt.Time.Format(time.RFC3339)
	}
	if userID > 0 {
		err = s.db.QueryRowContext(ctx, `SELECT id FROM user_coupons WHERE user_id = ? AND campaign_id = (SELECT id FROM coupon_campaigns WHERE code = ?)`, userID, welcomeCouponCode).Scan(&campaign.CouponID)
		if err == nil {
			campaign.Claimed = true
		} else if !errors.Is(err, sql.ErrNoRows) {
			return CouponCampaign{}, err
		}
	}
	return campaign, nil
}

func (s *Store) UpdateWelcomeCoupon(campaign CouponCampaign) (CouponCampaign, error) {
	campaign.TitleZh = strings.TrimSpace(campaign.TitleZh)
	campaign.TitleEn = strings.TrimSpace(campaign.TitleEn)
	campaign.TitleVi = strings.TrimSpace(campaign.TitleVi)
	campaign.DescriptionZh = strings.TrimSpace(campaign.DescriptionZh)
	campaign.DescriptionEn = strings.TrimSpace(campaign.DescriptionEn)
	campaign.DescriptionVi = strings.TrimSpace(campaign.DescriptionVi)
	if campaign.TitleZh == "" || campaign.TitleEn == "" || campaign.TitleVi == "" ||
		campaign.MinimumSpend < 1 || campaign.DiscountAmount < 1 || campaign.DiscountAmount > campaign.MinimumSpend ||
		utf8Length(campaign.TitleZh) > 120 || utf8Length(campaign.TitleEn) > 120 || utf8Length(campaign.TitleVi) > 120 ||
		utf8Length(campaign.DescriptionZh) > 255 || utf8Length(campaign.DescriptionEn) > 255 || utf8Length(campaign.DescriptionVi) > 255 {
		return CouponCampaign{}, ErrInvalid
	}
	startsAt, err := time.Parse(time.RFC3339, campaign.StartsAt)
	if err != nil {
		return CouponCampaign{}, ErrInvalid
	}
	var endsAt any
	if strings.TrimSpace(campaign.EndsAt) != "" {
		parsed, parseErr := time.Parse(time.RFC3339, campaign.EndsAt)
		if parseErr != nil || !parsed.After(startsAt) {
			return CouponCampaign{}, ErrInvalid
		}
		endsAt = parsed
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	result, err := s.db.ExecContext(ctx, `UPDATE coupon_campaigns SET title_zh = ?, title_en = ?, title_vi = ?, description_zh = ?, description_en = ?, description_vi = ?, minimum_spend = ?, discount_amount = ?, starts_at = ?, ends_at = ?, is_active = ? WHERE code = ?`,
		campaign.TitleZh, campaign.TitleEn, campaign.TitleVi,
		campaign.DescriptionZh, campaign.DescriptionEn, campaign.DescriptionVi,
		campaign.MinimumSpend, campaign.DiscountAmount, startsAt, endsAt, campaign.Active, welcomeCouponCode)
	if err != nil {
		return CouponCampaign{}, err
	}
	if count, _ := result.RowsAffected(); count == 0 {
		var exists int
		if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM coupon_campaigns WHERE code = ?`, welcomeCouponCode).Scan(&exists); err != nil {
			return CouponCampaign{}, err
		}
		if exists == 0 {
			return CouponCampaign{}, ErrNotFound
		}
	}
	return s.WelcomeCoupon(0)
}

func (s *Store) ClaimWelcomeCoupon(userID int64) (UserCoupon, error) {
	if s.db == nil {
		return UserCoupon{}, ErrUnauthorized
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	var activityID int64
	if err := s.db.QueryRowContext(ctx, `SELECT activity_id FROM coupon_campaigns WHERE code = ?`, welcomeCouponCode).Scan(&activityID); errors.Is(err, sql.ErrNoRows) {
		return UserCoupon{}, ErrCouponUnavailable
	} else if err != nil {
		return UserCoupon{}, err
	}
	return s.ClaimCoupon(userID, activityID)
}

func (s *Store) ClaimCoupon(userID, activityID int64) (UserCoupon, error) {
	if userID <= 0 || s.db == nil {
		return UserCoupon{}, ErrUnauthorized
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return UserCoupon{}, err
	}
	defer func() { _ = tx.Rollback() }()

	var minimumSpend, discountAmount int
	var startsAt time.Time
	var endsAt sql.NullTime
	var maxClaimCount sql.NullInt64
	var claimedCount int64
	var active bool
	var campaignID int64
	err = tx.QueryRowContext(ctx, `SELECT id, minimum_spend, discount_amount, starts_at, ends_at, is_active, max_claims, claimed_count FROM coupon_campaigns WHERE activity_id = ? FOR UPDATE`, activityID).Scan(
		&campaignID, &minimumSpend, &discountAmount, &startsAt, &endsAt, &active, &maxClaimCount, &claimedCount,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return UserCoupon{}, ErrCouponUnavailable
	}
	if err != nil {
		return UserCoupon{}, err
	}
	now := time.Now()
	var existingID int64
	var existingStatus string
	err = tx.QueryRowContext(ctx, `SELECT id, status FROM user_coupons WHERE user_id = ? AND campaign_id = ?`, userID, campaignID).Scan(&existingID, &existingStatus)
	if err == nil {
		if existingStatus != "available" {
			return UserCoupon{}, ErrCouponUnavailable
		}
		coupon, getErr := couponByID(ctx, tx, existingID, userID)
		if getErr != nil {
			return UserCoupon{}, getErr
		}
		if err := tx.Commit(); err != nil {
			return UserCoupon{}, err
		}
		return coupon, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return UserCoupon{}, err
	}
	if !active || startsAt.After(now) || (endsAt.Valid && !endsAt.Time.After(now)) || (maxClaimCount.Valid && claimedCount >= maxClaimCount.Int64) {
		return UserCoupon{}, ErrCouponUnavailable
	}

	var expiry any
	if endsAt.Valid {
		expiry = endsAt.Time
	}
	result, err := tx.ExecContext(ctx, `INSERT INTO user_coupons (user_id, campaign_id, minimum_spend, discount_amount, expires_at) VALUES (?, ?, ?, ?, ?)`, userID, campaignID, minimumSpend, discountAmount, expiry)
	if err != nil {
		return UserCoupon{}, err
	}
	couponID, err := result.LastInsertId()
	if err != nil {
		return UserCoupon{}, err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE coupon_campaigns SET claimed_count = claimed_count + 1 WHERE id = ?`, campaignID); err != nil {
		return UserCoupon{}, err
	}
	coupon, err := couponByID(ctx, tx, couponID, userID)
	if err != nil {
		return UserCoupon{}, err
	}
	if err := tx.Commit(); err != nil {
		return UserCoupon{}, err
	}
	return coupon, nil
}

func (s *Store) UserCoupons(userID int64) ([]UserCoupon, error) {
	if userID <= 0 {
		return nil, ErrUnauthorized
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	rows, err := s.db.QueryContext(ctx, `SELECT uc.id, cc.code, cc.title_zh, cc.title_en, cc.title_vi, uc.minimum_spend, uc.discount_amount, uc.expires_at, uc.status FROM user_coupons uc JOIN coupon_campaigns cc ON cc.id = uc.campaign_id WHERE uc.user_id = ? AND uc.status = 'available' AND (uc.expires_at IS NULL OR uc.expires_at > NOW()) ORDER BY uc.claimed_at DESC, uc.id DESC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	coupons := make([]UserCoupon, 0)
	for rows.Next() {
		var coupon UserCoupon
		var expiresAt sql.NullTime
		if err := rows.Scan(&coupon.ID, &coupon.CampaignCode, &coupon.TitleZh, &coupon.TitleEn, &coupon.TitleVi, &coupon.MinimumSpend, &coupon.DiscountAmount, &expiresAt, &coupon.Status); err != nil {
			return nil, err
		}
		if expiresAt.Valid {
			coupon.ExpiresAt = expiresAt.Time.Format(time.RFC3339)
		}
		coupons = append(coupons, coupon)
	}
	return coupons, rows.Err()
}

type couponQuery interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}

func couponByID(ctx context.Context, query couponQuery, id, userID int64) (UserCoupon, error) {
	var coupon UserCoupon
	var expiresAt sql.NullTime
	err := query.QueryRowContext(ctx, `SELECT uc.id, cc.code, cc.title_zh, cc.title_en, cc.title_vi, uc.minimum_spend, uc.discount_amount, uc.expires_at, uc.status FROM user_coupons uc JOIN coupon_campaigns cc ON cc.id = uc.campaign_id WHERE uc.id = ? AND uc.user_id = ?`, id, userID).Scan(
		&coupon.ID, &coupon.CampaignCode, &coupon.TitleZh, &coupon.TitleEn, &coupon.TitleVi,
		&coupon.MinimumSpend, &coupon.DiscountAmount, &expiresAt, &coupon.Status,
	)
	if err != nil {
		return UserCoupon{}, err
	}
	if expiresAt.Valid {
		coupon.ExpiresAt = expiresAt.Time.Format(time.RFC3339)
	}
	return coupon, nil
}

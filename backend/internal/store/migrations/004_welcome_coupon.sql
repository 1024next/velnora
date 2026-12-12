CREATE TABLE IF NOT EXISTS coupon_campaigns (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(48) NOT NULL UNIQUE,
  title_zh VARCHAR(120) NOT NULL,
  title_en VARCHAR(120) NOT NULL,
  title_vi VARCHAR(120) NOT NULL,
  description_zh VARCHAR(255) NOT NULL DEFAULT '',
  description_en VARCHAR(255) NOT NULL DEFAULT '',
  description_vi VARCHAR(255) NOT NULL DEFAULT '',
  minimum_spend INT NOT NULL,
  discount_amount INT NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NULL,
  max_claims INT NULL,
  claimed_count INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_coupon_campaign_active_dates (is_active, starts_at, ends_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_coupons (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  campaign_id BIGINT NOT NULL,
  minimum_spend INT NOT NULL,
  discount_amount INT NOT NULL,
  expires_at DATETIME NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'available',
  order_id VARCHAR(32) NULL,
  claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  redeemed_at DATETIME NULL,
  UNIQUE KEY uq_user_coupon_campaign (user_id, campaign_id),
  KEY idx_user_coupons_user_status_expiry (user_id, status, expires_at),
  KEY idx_user_coupons_order (order_id),
  CONSTRAINT fk_user_coupons_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_user_coupons_campaign FOREIGN KEY (campaign_id) REFERENCES coupon_campaigns(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE orders ADD COLUMN discount_amount INT NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN coupon_id BIGINT NULL;

INSERT INTO coupon_campaigns (code,title_zh,title_en,title_vi,description_zh,description_en,description_vi,minimum_spend,discount_amount,starts_at,ends_at,max_claims,is_active)
VALUES ('WELCOME_199_20','新人满减券','Welcome coupon','Ưu đãi chào mừng','订单满 ¥199 可减 ¥20，每位顾客限领一次。','Save ¥20 on orders of ¥199 or more. One per customer.','Giảm ¥20 cho đơn từ ¥199. Mỗi khách nhận một lần.',199,20,NOW(),NULL,NULL,1)
ON DUPLICATE KEY UPDATE code=VALUES(code);

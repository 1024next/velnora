CREATE TABLE IF NOT EXISTS inventory_movements (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id VARCHAR(64) NOT NULL,
  delta INT NOT NULL,
  stock_before INT NOT NULL,
  stock_after INT NOT NULL,
  reason VARCHAR(255) NOT NULL,
  reference_type VARCHAR(32) NOT NULL DEFAULT '',
  reference_id VARCHAR(64) NOT NULL DEFAULT '',
  actor_type VARCHAR(16) NOT NULL,
  actor_id BIGINT NOT NULL DEFAULT 0,
  actor_name VARCHAR(64) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_inventory_product_created (product_id, created_at),
  KEY idx_inventory_reference (reference_type, reference_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_notifications (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  title_zh VARCHAR(160) NOT NULL,
  title_en VARCHAR(160) NOT NULL,
  title_vi VARCHAR(160) NOT NULL,
  body_zh VARCHAR(255) NOT NULL,
  body_en VARCHAR(255) NOT NULL,
  body_vi VARCHAR(255) NOT NULL,
  link VARCHAR(128) NOT NULL DEFAULT '',
  recipient_count INT NOT NULL,
  created_by_id BIGINT NOT NULL,
  created_by_name VARCHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_admin_notifications_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE admin_users ADD COLUMN role VARCHAR(24) NOT NULL DEFAULT 'admin';
UPDATE admin_users SET role = 'super_admin' WHERE id = (SELECT first_admin_id FROM (SELECT MIN(id) AS first_admin_id FROM admin_users) AS first_admin);
ALTER TABLE product_reviews ADD COLUMN status VARCHAR(16) NOT NULL DEFAULT 'visible';
ALTER TABLE product_reviews ADD COLUMN moderation_reason VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE product_reviews ADD COLUMN moderated_by BIGINT NOT NULL DEFAULT 0;
ALTER TABLE product_reviews ADD COLUMN moderated_at TIMESTAMP NULL DEFAULT NULL;
CREATE INDEX idx_reviews_status_created ON product_reviews (status, created_at);
ALTER TABLE orders ADD INDEX idx_orders_created_status (created_at, status);
ALTER TABLE inventory_movements ADD INDEX idx_inventory_created (created_at);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_id BIGINT NOT NULL,
  actor_name VARCHAR(64) NOT NULL,
  actor_role VARCHAR(24) NOT NULL,
  action VARCHAR(64) NOT NULL,
  target_type VARCHAR(32) NOT NULL,
  target_id VARCHAR(64) NOT NULL DEFAULT '',
  reason VARCHAR(255) NOT NULL DEFAULT '',
  ip VARCHAR(64) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_admin_audit_created (created_at),
  KEY idx_admin_audit_actor (actor_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

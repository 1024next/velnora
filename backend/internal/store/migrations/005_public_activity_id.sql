ALTER TABLE coupon_campaigns ADD COLUMN activity_id BIGINT NULL AFTER id;

UPDATE coupon_campaigns SET activity_id = id + 10000 WHERE activity_id IS NULL;

ALTER TABLE coupon_campaigns MODIFY activity_id BIGINT NOT NULL;

CREATE UNIQUE INDEX uq_coupon_campaign_activity_id ON coupon_campaigns (activity_id);

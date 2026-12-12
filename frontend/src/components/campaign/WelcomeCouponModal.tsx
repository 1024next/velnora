import { createPortal } from "react-dom";
import { LoadingMark } from "../ui";
import { useI18n } from "../../lib/i18n";
import type { CouponCampaign } from "../../types/shop";

interface Props {
  campaign: CouponCampaign;
  claimed: boolean;
  claiming: boolean;
  onClaim: () => void;
  onClose: () => void;
}

export function WelcomeCouponModal({ campaign, claimed, claiming, onClaim, onClose }: Props) {
  const { t, locale } = useI18n();
  const title = locale === "en" ? campaign.titleEn : locale === "vi" ? campaign.titleVi : campaign.titleZh;
  const description = locale === "en" ? campaign.descriptionEn : locale === "vi" ? campaign.descriptionVi : campaign.descriptionZh;
  return createPortal(
    <div className="welcome-coupon-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="welcome-coupon-modal" role="dialog" aria-modal="true" aria-labelledby="welcome-coupon-title">
        <button className="welcome-coupon-close" type="button" aria-label={t("common.close")} onClick={onClose}>×</button>
        <span className="welcome-coupon-eyebrow">VELNORA · {t("campaign.welcome")}</span>
        <h2 id="welcome-coupon-title">{title}</h2>
        <p className="welcome-coupon-intro">{description}</p>
        <div className="welcome-coupon-value">
          <strong>¥{campaign.discountAmount}</strong>
          <span>{t("campaign.off")}</span>
        </div>
        <p className="welcome-coupon-threshold">{t("campaign.minimumSpend", { amount: campaign.minimumSpend })}</p>
        <button className="welcome-coupon-claim pressable" type="button" disabled={claiming || claimed} onClick={onClaim}>
          {claiming ? <LoadingMark /> : null}
          {claiming ? t("campaign.claiming") : claimed ? t("campaign.claimed") : t("campaign.claim")}
        </button>
        <button className="welcome-coupon-later" type="button" onClick={onClose}>{t("campaign.later")}</button>
      </section>
    </div>,
    document.body,
  );
}

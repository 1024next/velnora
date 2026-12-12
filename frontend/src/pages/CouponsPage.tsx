import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { couponApi } from "../api";
import { Icon } from "../components/Icon";
import { LoadingMark, Screen } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { formatYuan } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import type { CouponCampaign, UserCoupon } from "../types/shop";

function localizedTitle(item: Pick<UserCoupon, "titleZh" | "titleEn" | "titleVi"> | CouponCampaign, locale: string) {
  return locale === "en" ? item.titleEn : locale === "vi" ? item.titleVi : item.titleZh;
}

export function CouponsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, locale } = useI18n();
  const token = useShopStore((state) => state.token);
  const requestedActivityId = Number(new URLSearchParams(location.search).get("activityId") ?? 0);
  const [coupons, setCoupons] = useState<UserCoupon[]>([]);
  const [campaign, setCampaign] = useState<CouponCampaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState("");
  const autoClaimKey = useRef("");
  const claimLock = useRef(false);
  const requestController = useRef<AbortController | null>(null);
  const tRef = useRef(t);
  tRef.current = t;

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    setCoupons([]);
    setCampaign(null);
    try {
      const [available, offer] = await Promise.all([
        token ? couponApi.mine(token, signal) : Promise.resolve([]),
        couponApi.welcome(token || undefined, signal),
      ]);
      if (signal?.aborted) return;
      setCoupons(available);
      setCampaign(offer);
      setError("");
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : tRef.current("coupons.loadFailed"));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();
    requestController.current = controller;
    void load(controller.signal);
    return () => {
      requestController.current?.abort();
      requestController.current = null;
    };
  }, [load]);

  function retryLoad() {
    requestController.current?.abort();
    const controller = new AbortController();
    requestController.current = controller;
    void load(controller.signal);
  }

  const claim = useCallback(async (activityId = campaign?.activityId) => {
    if (!activityId) return;
    if (!token) {
      navigate(`/register?activityId=${activityId}`, { state: { from: `/coupons?activityId=${activityId}` } });
      return;
    }
    if (claimLock.current) return;
    claimLock.current = true;
    setClaiming(true);
    setError("");
    try {
      const coupon = await couponApi.claim(activityId, token);
      setCoupons((current) => [coupon, ...current.filter((item) => item.id !== coupon.id)]);
      setCampaign((current) => current ? { ...current, claimed: true, couponId: coupon.id } : current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("coupons.claimFailed"));
    } finally {
      claimLock.current = false;
      setClaiming(false);
    }
  }, [campaign?.activityId, navigate, t, token]);

  useEffect(() => {
    if (!token || !requestedActivityId || loading || !campaign || campaign.activityId !== requestedActivityId) return;
    const key = `${token}:${requestedActivityId}`;
    if (autoClaimKey.current === key) return;
    autoClaimKey.current = key;
    if (campaign.claimed) {
      navigate("/coupons", { replace: true });
      return;
    }
    void claim(requestedActivityId).finally(() => {
      navigate("/coupons", { replace: true });
    });
  }, [campaign, claim, loading, navigate, requestedActivityId, token]);

  const canClaim = campaign?.active && !campaign.claimed;
  return (
    <Screen tone="quiet" variant="list" pcWidth="medium">
      <StickyPageHeader title={t("account.coupons")} onBack={() => navigate("/account")} backLabel={t("common.back")} tone="quiet" />
      {loading ? <div className="coupon-center-loading"><LoadingMark />{t("coupons.loading")}</div> : null}
      {error ? <p className="form-error coupon-center-error">{error}</p> : null}
      {!loading && coupons.length > 0 ? (
        <section className="coupon-center-list" aria-label={t("account.coupons")}>
          {coupons.map((coupon) => (
            <article className="coupon-wallet-card" key={coupon.id}>
              <div className="coupon-wallet-main">
                <div className="coupon-wallet-value"><strong>{formatYuan(coupon.discountAmount, locale)}</strong><span>{t("campaign.off")}</span></div>
                <div className="coupon-wallet-info">
                  <strong>{localizedTitle(coupon, locale)}</strong>
                  <span>{t("campaign.minimumSpend", { amount: coupon.minimumSpend })}</span>
                  {coupon.expiresAt ? <small>{t("coupons.expires", { date: new Date(coupon.expiresAt).toLocaleDateString(locale) })}</small> : <small>{t("coupons.noExpiry")}</small>}
                </div>
                <button type="button" className="coupon-wallet-use" onClick={() => navigate("/cart")}>{t("account.couponUse")}</button>
              </div>
              <div className="coupon-wallet-code"><span>{coupon.campaignCode}</span><span>{t("coupons.available")}</span></div>
            </article>
          ))}
        </section>
      ) : null}
      {!loading && canClaim && campaign ? (
        <article className="coupon-wallet-card coupon-wallet-offer">
          <div className="coupon-wallet-offer-label"><Icon name="sparkles" size={16} />{t("campaign.welcome")}</div>
          <div className="coupon-wallet-main">
            <div className="coupon-wallet-value"><strong>{formatYuan(campaign.discountAmount, locale)}</strong><span>{t("campaign.off")}</span></div>
            <div className="coupon-wallet-info">
              <strong>{localizedTitle(campaign, locale)}</strong>
              <span>{t("campaign.minimumSpend", { amount: campaign.minimumSpend })}</span>
            </div>
            <button type="button" className="coupon-wallet-use" disabled={claiming} onClick={() => void claim(campaign.activityId)}>
              {claiming ? <LoadingMark /> : null}{claiming ? t("campaign.claiming") : token ? t("campaign.claim") : t("account.couponRegister")}
            </button>
          </div>
          <div className="coupon-wallet-description">{localizedDescription(campaign, locale)}</div>
        </article>
      ) : null}
      {!loading && !error && coupons.length === 0 && !canClaim ? (
        <div className="coupon-center-empty">
          <Icon name="ticket" size={28} />
          <strong>{t("coupons.empty")}</strong>
          <span>{t("coupons.emptyDesc")}</span>
          {!token ? <button type="button" onClick={() => navigate("/register")}>{t("account.couponRegister")}</button> : null}
        </div>
      ) : null}
      {!loading && error ? <button type="button" className="coupon-retry-button" onClick={retryLoad}>{t("coupons.retry")}</button> : null}
    </Screen>
  );
}

function localizedDescription(campaign: CouponCampaign, locale: string) {
  return locale === "en" ? campaign.descriptionEn : locale === "vi" ? campaign.descriptionVi : campaign.descriptionZh;
}

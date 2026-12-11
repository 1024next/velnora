import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Screen, SectionLabel } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { useI18n } from "../lib/i18n";
import { buildServicePolicySections } from "../content/servicePolicy";
import { useShopStore } from "../stores/useShopStore";

export function ServicePolicyPage() {
  const navigate = useNavigate();
  const { t, L } = useI18n();
  const catalog = useShopStore((state) => state.catalog);

  const sections = buildServicePolicySections(L, catalog.shop.shipNote);

  return (
    <Screen tone="quiet" variant="list" pcWidth="narrow">
      <StickyPageHeader
        title={L("配送与售后", "Shipping & Returns", "Vận chuyển & hậu mãi")}
        onBack={() => navigate(-1)}
        backLabel={t("common.back")}
        tone="quiet"
      />

      <div className="stack service-policy-stack">
        <div className="service-policy-intro">
          <p className="note">
            {L(
              "发货节奏、物流协助与售后处理方式。",
              "Dispatch details, delivery help, and after-sales support.",
              "Thông tin gửi hàng, hỗ trợ giao nhận và hậu mãi.",
            )}
          </p>
        </div>
        {sections.map((section) => (
          <section key={section.title}>
            <SectionLabel>{section.title}</SectionLabel>
            <div className="glass service-policy-panel">
              {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </div>
          </section>
        ))}
        <button type="button" className="glass single pressable" onClick={() => navigate("/support")}>
          <span className="row-icon"><Icon name="headset" size={20} /></span>
          <span className="row-text">
            <span className="row-title">{L("联系在线客服", "Contact support", "Liên hệ hỗ trợ")}</span>
            <span className="row-sub">{L("09:00–22:00", "09:00–22:00", "09:00–22:00")}</span>
          </span>
          <Icon name="chevron" size={15} className="chevron" />
        </button>
      </div>
    </Screen>
  );
}

import { useNavigate } from "react-router-dom";
import { PrimaryDock, Row, Screen } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { formatYuan, iconFor } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useProductNavigation } from "../lib/productNavigation";
import { useShopStore } from "../stores/useShopStore";

export function FavoritesPage() {
  const navigate = useNavigate();
  const openProduct = useProductNavigation();
  const { t, productText } = useI18n();
  const favorites = useShopStore((state) => state.favorites);
  const products = useShopStore((state) => state.catalog.products);
  const items = favorites
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <Screen
      tone="quiet"
      variant="list"
      dock={items.length === 0 ? <PrimaryDock label={t("common.goShop")} onClick={() => navigate("/shop")} /> : undefined}
    >
      <StickyPageHeader title={t("account.myFavorites")} onBack={() => navigate("/account")} backLabel={t("common.back")} tone="quiet" />
      {items.length === 0 ? (
        <p className="note">{t("account.favEmpty")}</p>
      ) : (
        <div className="glass panel-list">
          {items.map((product) => (
            <Row
              key={product.id}
              icon={iconFor(product.category)}
              image={product.image}
              title={productText(product, "name")}
              sub={`${productText(product, "summary")} · ${t("account.copy.stockLeft", { stock: product.stock })}`}
              value={formatYuan(product.price)}
              muted={product.stock <= 0}
              chevron
              onClick={() => openProduct(product.id)}
              animated={false}
            />
          ))}
        </div>
      )}
    </Screen>
  );
}

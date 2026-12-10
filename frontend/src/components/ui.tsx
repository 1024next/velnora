import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { useI18n, type MessageKey } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import { Icon } from "./Icon";
import { VelnoraMark } from "./Logo";

function cx(...parts: Array<string | false | undefined | null>) {
  return parts.filter(Boolean).join(" ");
}

export function LoadingMark() {
  return <span className="button-loading-mark" aria-hidden="true" />;
}

function useCount(target: number, animate: boolean) {
  const [value, setValue] = useState(animate ? 0 : target);
  useEffect(() => {
    if (!animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / 400);
      const eased = 1 - (1 - progress) ** 3;
      setValue(Math.round(target * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, animate]);
  return value;
}

export function Figure({
  value,
  unit,
  unitPlacement = "end",
  size = "hero",
  animate = false,
}: {
  value: number;
  unit?: string;
  unitPlacement?: "start" | "end";
  size?: "hero" | "panel" | "tile";
  animate?: boolean;
}) {
  const shown = useCount(value, animate);
  return (
    <p className={`figure figure-${size}`}>
      {unit && unitPlacement === "start" ? <span className="figure-unit prefix">{unit}</span> : null}
      <span className="figure-digits">{shown.toLocaleString("zh-CN")}</span>
      {unit && unitPlacement === "end" ? <span className="figure-unit suffix">{unit}</span> : null}
    </p>
  );
}

function PcNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useI18n();
  const cartCount = useShopStore((state) => state.cart.reduce((sum, line) => sum + line.qty, 0));
  const activeTab: TabKey | "" =
    pathname === "/"
      ? "home"
      : pathname.startsWith("/shop") || pathname.startsWith("/product")
        ? "shop"
        : pathname.startsWith("/cart") || pathname.startsWith("/checkout")
          ? "cart"
          : pathname.startsWith("/account") || pathname.startsWith("/orders") || pathname.startsWith("/support") || pathname.startsWith("/auth")
            ? "account"
            : "";

  return (
    <header className="pc-nav">
      <div className="pc-nav-inner">
        <button type="button" className="pc-brand" onClick={() => navigate("/")}>
          <VelnoraMark size={32} />
          <span>VELNORA</span>
        </button>
        <nav className="pc-nav-links" aria-label="Main">
          {tabs.map((tab) => {
            const label = t(tab.labelKey);
            const badge = tab.name === "cart" && cartCount > 0 ? (cartCount > 99 ? "99+" : String(cartCount)) : "";
            return (
              <button
                key={tab.name}
                type="button"
                className={cx("pc-nav-link", activeTab === tab.name && "active")}
                onClick={() => navigate(tab.to)}
              >
                <span>{label}</span>
                {badge ? <span className="pc-nav-badge">{badge}</span> : null}
              </button>
            );
          })}
        </nav>
        <div className="pc-nav-right">
          <button
            type="button"
            className="pc-nav-icon pressable"
            aria-label={t("common.search")}
            onClick={() => {
              if (pathname.startsWith("/shop")) {
                sessionStorage.removeItem("velnora-focus-search");
                window.dispatchEvent(new Event("velnora-focus-shop-search"));
              } else {
                sessionStorage.setItem("velnora-focus-search", "1");
                navigate("/shop");
              }
            }}
          >
            <Icon name="search" size={17} />
          </button>
          <LangToggle />
          <button
            type="button"
            className="pc-nav-icon pressable"
            aria-label={t("home.notifications")}
            onClick={() => navigate("/notifications")}
          >
            <Icon name="bell" size={17} />
          </button>
        </div>
      </div>
    </header>
  );
}

export function Screen({
  tone,
  variant = "hero",
  pcWidth = "wide",
  children,
  dock,
}: {
  tone: "quiet" | "scenic" | "warm";
  variant?: "hero" | "list";
  pcWidth?: "wide" | "medium" | "narrow";
  children: ReactNode;
  dock?: ReactNode;
}) {
  return (
    <div className={cx("shell", `tone-${tone}`)}>
      <PcNav />
      <main className={cx("screen-pad", `variant-${variant}`, `pc-w-${pcWidth}`)}>{children}</main>
      {dock}
    </div>
  );
}

export function BackToTop() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setVisible(window.scrollY > 420);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  if (!visible) return null;
  return (
    <button
      type="button"
      className="glass back-to-top pressable"
      aria-label={t("common.backToTop")}
      title={t("common.backToTop")}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      <Icon name="up" size={19} />
    </button>
  );
}

export function IconButton({
  name,
  label,
  onClick,
  large = false,
  active = false,
}: {
  name: string;
  label: string;
  onClick: () => void;
  large?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={cx("glass", "icon-circle", "pressable", large && "lg", active && "active")}
      aria-label={label}
      aria-pressed={active || undefined}
      onClick={onClick}
    >
      <Icon name={name} size={large ? 24 : 20} />
    </button>
  );
}

export function Pill({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="glass pill pressable" onClick={onClick}>
      <span className="glyph">
        <Icon name="arrow" size={13} />
      </span>
      {children}
    </button>
  );
}

export function Row({
  icon,
  image,
  title,
  sub,
  value,
  current = false,
  muted = false,
  chevron = false,
  onClick,
}: {
  icon?: string;
  image?: string;
  title: string;
  sub?: string;
  value?: string;
  current?: boolean;
  muted?: boolean;
  chevron?: boolean;
  onClick?: () => void;
}) {
  const className = cx("row", Boolean(sub) && "sub", !icon && !image && "plain", current && "current", muted && "muted");
  const body = (
    <>
      {image ? (
        <img className="row-thumb" src={image} alt={title} loading="lazy" />
      ) : icon ? (
        <span className="row-icon">
          <Icon name={icon} size={18} />
        </span>
      ) : null}
      <span className="row-text">
        <span className="row-title">{title}</span>
        {sub ? <span className="row-sub">{sub}</span> : null}
      </span>
      {value ? <span className="row-value">{value}</span> : null}
      {chevron ? <Icon name="chevron" size={13} className="chevron" /> : null}
    </>
  );
  if (!onClick) return <div className={className}>{body}</div>;
  return (
    <button type="button" className={cx(className, "pressable")} onClick={onClick}>
      {body}
    </button>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="section-label">{children}</h2>;
}

type TabKey = "home" | "shop" | "cart" | "account";

const tabs: Array<{ to: string; icon: string; labelKey: MessageKey; name: TabKey }> = [
  { to: "/", icon: "home", labelKey: "tab.home", name: "home" },
  { to: "/shop", icon: "shelf", labelKey: "tab.shop", name: "shop" },
  { to: "/cart", icon: "bag", labelKey: "tab.cart", name: "cart" },
  { to: "/account", icon: "person", labelKey: "tab.account", name: "account" },
];

export function LangToggle() {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const label = locale === "zh" ? "中文" : locale === "en" ? "EN" : "VI";
  const options: Array<{ code: "zh" | "en" | "vi"; title: string; sub: string }> = [
    { code: "zh", title: "简体中文", sub: "CNY · ¥" },
    { code: "en", title: "English", sub: "USD · $" },
    { code: "vi", title: "Tiếng Việt", sub: "VND · ₫" },
  ];

  return (
    <>
      <button
        type="button"
        className="glass lang-toggle pressable"
        onClick={() => setOpen(true)}
      >
        <Icon name="globe" size={14} />
        <span>{label}</span>
      </button>
      {open ? (
        <Sheet title={t("account.language")} onClose={() => setOpen(false)}>
          <div className="glass panel-list">
            {options.map((opt) => (
              <Row
                key={opt.code}
                icon={locale === opt.code ? "check" : "globe"}
                title={opt.title}
                sub={opt.sub}
                current={locale === opt.code}
                onClick={() => {
                  setLocale(opt.code);
                  setOpen(false);
                }}
              />
            ))}
          </div>
        </Sheet>
      ) : null}
    </>
  );
}

export function TabBar({ current }: { current: TabKey }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const cartCount = useShopStore((state) => state.cart.reduce((sum, line) => sum + line.qty, 0));
  const index = Math.max(0, tabs.findIndex((tab) => tab.name === current));
  return (
    <div className="tab-dock">
      <nav className="glass tabbar" aria-label="Main">
        <span
          className="tab-pill"
          style={{
            width: `calc((100% - 8px) / ${tabs.length})`,
            left: `calc(4px + (100% - 8px) * ${index} / ${tabs.length})`,
          }}
        />
        {tabs.map((tab) => {
          const label = t(tab.labelKey);
          const badge = tab.name === "cart" && cartCount > 0 ? (cartCount > 99 ? "99+" : String(cartCount)) : "";
          return (
            <button
              key={tab.name}
              type="button"
              className={cx("tab", "pressable", current === tab.name && "active")}
              aria-current={current === tab.name ? "page" : undefined}
              onClick={() => navigate(tab.to)}
            >
              <span className="tab-icon-wrap">
                <Icon name={tab.icon} size={21} />
                {badge ? <span className="tab-badge">{badge}</span> : null}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
      <IconButton
        large
        name="search"
        label={t("common.search")}
        onClick={() => {
          if (current === "shop") {
            window.dispatchEvent(new Event("velnora-focus-shop-search"));
            return;
          }
          sessionStorage.setItem("velnora-focus-search", "1");
          navigate("/shop");
        }}
      />
    </div>
  );
}

export function PrimaryDock({
  label,
  onClick,
  disabled = false,
  type = "button",
  form,
  loading = false,
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  form?: string;
  loading?: boolean;
}) {
  return (
    <div className="primary-dock">
      <button className="primary pressable" type={type} form={form} disabled={disabled || loading} aria-busy={loading} onClick={onClick}>
        {loading ? <LoadingMark /> : null}
        {label}
      </button>
    </div>
  );
}

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const [closing, setClosing] = useState(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const triggerClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => closeRef.current(), 230);
  };

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") triggerClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return createPortal(
    <div className={cx("scrim", closing && "is-closing")} onClick={triggerClose} role="presentation">
      <div
        className={cx("glass", "sheet", closing && "is-closing")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="grabber" />
        <button type="button" className="sheet-close pressable" aria-label={t("common.close")} onClick={triggerClose}>
          <Icon name="x" size={18} />
        </button>
        <div className="sheet-title">{title}</div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
  type = "text",
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputMode?: "text" | "numeric" | "tel";
  type?: "text" | "password" | "tel";
  autoComplete?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

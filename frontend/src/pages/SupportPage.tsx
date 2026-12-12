import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { LoadingMark, Screen } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { supportApi, type SupportMessage } from "../api";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import { useProductNavigation } from "../lib/productNavigation";
import type { Product } from "../types/shop";
import type { ChatMessage } from "../types/support";

function getGuestSessionId() {
  const key = "velnora-support-sid";
  try {
    let sid = localStorage.getItem(key);
    if (!sid) {
      sid = `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      localStorage.setItem(key, sid);
    }
    return sid;
  } catch {
    return `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }
}

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function SupportPage() {
  const navigate = useNavigate();
  const openProduct = useProductNavigation();
  const location = useLocation();
  const { t, locale, formatPrice, productText } = useI18n();
  const token = useShopStore((state) => state.token);
  const product = (location.state as { product?: Product } | null)?.product;
  const [sessionId] = useState(getGuestSessionId);

  const welcomeMsg: ChatMessage = {
    id: "welcome",
    role: "agent",
    text: t("support.copy.hiWelcomeToVelnoraStudio"),
    time: nowTime(),
  };

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMsg]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let requestController: AbortController | null = null;
    const fetchHistory = () => {
      if (!active || document.visibilityState === "hidden" || requestController) return;
      const controller = new AbortController();
      requestController = controller;
      supportApi.history(sessionId, token || undefined, controller.signal)
        .then((rows: SupportMessage[]) => {
          if (!active || controller.signal.aborted || !Array.isArray(rows)) return;
          const mapped: ChatMessage[] = rows.map((r) => ({
            id: `srv-${r.id}`,
            role: r.sender === "agent" ? "agent" : "user",
            text: r.content,
            time: r.createdAt.slice(-5) || nowTime(),
          }));
          setMessages([welcomeMsg, ...mapped]);
        })
        .catch(() => {})
        .finally(() => {
          if (requestController === controller) requestController = null;
        });
    };
    fetchHistory();
    const timer = window.setInterval(fetchHistory, 5000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") fetchHistory();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      requestController?.abort();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.clearInterval(timer);
    };
  }, [token, locale]);

  const quickQuestions = [
    t("support.quickQuestion.shippingTime"),
    t("support.quickQuestion.returns"),
    t("support.quickQuestion.giftWrap"),
    t("support.quickQuestion.studioHours"),
  ];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setSendError("");
    try {
      const created = await supportApi.send(sessionId, clean, token || undefined);
      setInput((current) => current === clean ? "" : current);
      setMessages((prev) => [
        ...prev,
        { id: `srv-${created.id}`, role: "user", text: created.content, time: created.createdAt.slice(-5) || nowTime() },
      ]);
    } catch {
      setSendError(t("support.copy.sendFailed"));
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen
      tone="quiet"
      variant="list"
      pcWidth="narrow"
      dock={
        <form
          className="support-dock"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          {sendError ? <p className="form-error support-send-error" role="alert">{sendError}</p> : null}
          <div className="glass support-input-bar">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("support.copy.typeAMessage")}
            />
            <button
              type="submit"
              className="support-send-btn pressable"
              aria-label={t("support.copy.send")}
              disabled={!input.trim() || sending}
              aria-busy={sending}
            >
              {sending ? <LoadingMark /> : <Icon name="send" size={16} />}
            </button>
          </div>
        </form>
      }
    >
      <StickyPageHeader
        title={t("support.copy.studioSupport")}
        onBack={() => navigate(-1)}
        backLabel={t("common.back")}
        tone="quiet"
        subtitle={<span className="support-header-status"><i className="support-online-dot" />{t("support.copy.online")}</span>}
      />

      {product ? (
        <button
          type="button"
          className="glass support-product-card"
          onClick={() => openProduct(product.id)}
        >
          {product.image ? <img src={product.image} alt={productText(product, "name")} /> : null}
          <div className="support-product-meta">
            <span className="support-product-tag">{t("support.copy.inquiringAbout")}</span>
            <strong>{productText(product, "name")}</strong>
            <span>{formatPrice(product.price)}</span>
          </div>
          <Icon name="chevron" size={15} className="chevron" />
        </button>
      ) : null}

      <div className="support-quick-list">
        {quickQuestions.map((q) => (
          <button key={q} type="button" className="glass support-quick-chip pressable" onClick={() => send(q)}>
            {q}
          </button>
        ))}
      </div>

      <div className="support-chat">
        {messages.map((msg) => (
          <div key={msg.id} className={`support-msg ${msg.role}`}>
            <div className={`support-bubble ${msg.role === "agent" ? "glass" : ""}`}>{msg.text}</div>
            <span className="support-time">{msg.time}</span>
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </Screen>
  );
}

import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { IconButton, Screen } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import type { Product } from "../types/shop";

interface ChatMessage {
  id: string;
  role: "agent" | "user";
  text: string;
  time: string;
}

interface ServerSupportMessage {
  id: number;
  sender: "agent" | "user";
  content: string;
  createdAt: string;
}

function getGuestSessionId() {
  const key = "velnora-support-sid";
  let sid = localStorage.getItem(key);
  if (!sid) {
    sid = `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    localStorage.setItem(key, sid);
  }
  return sid;
}

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function SupportPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { locale, t, L, formatPrice, productText } = useI18n();
  const token = useShopStore((state) => state.token);
  const product = (location.state as { product?: Product } | null)?.product;
  const sessionId = useRef(getGuestSessionId());

  const welcomeMsg: ChatMessage = {
    id: "welcome",
    role: "agent",
    text: L(
      "你好，欢迎来到 Velnora 工作室客服。请问有什么可以帮到你？",
      "Hi! Welcome to Velnora Studio Support. How can I help you today?",
      "Xin chào! Chào mừng đến với hỗ trợ Velnora. Chúng tôi có thể giúp gì cho bạn?",
    ),
    time: nowTime(),
  };

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMsg]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const fetchHistory = () => {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      fetch(`/api/support/messages?sessionId=${encodeURIComponent(sessionId.current)}`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .then((rows: ServerSupportMessage[]) => {
          if (!active || !Array.isArray(rows)) return;
          const mapped: ChatMessage[] = rows.map((r) => ({
            id: `srv-${r.id}`,
            role: r.sender === "agent" ? "agent" : "user",
            text: r.content,
            time: r.createdAt.slice(-5) || nowTime(),
          }));
          setMessages([welcomeMsg, ...mapped]);
        })
        .catch(() => {});
    };
    fetchHistory();
    const timer = window.setInterval(fetchHistory, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [token, locale]);

  const quickQuestions =
    locale === "vi"
      ? ["Khi nào đơn hàng được gửi?", "Chính sách đổi trả", "Có gói quà không?", "Giờ mở cửa xưởng"]
      : locale === "en"
        ? ["When will my order ship?", "Return & exchange policy", "Gift wrapping options", "Studio hours"]
        : ["什么时候发货？", "退换货怎么处理？", "支持礼盒包装吗？", "线下门店营业时间"];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setInput("");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      const res = await fetch("/api/support/messages", {
        method: "POST",
        headers,
        body: JSON.stringify({ sessionId: sessionId.current, content: clean }),
      });
      if (res.ok) {
        const created = (await res.json()) as ServerSupportMessage;
        setMessages((prev) => [
          ...prev,
          { id: `srv-${created.id}`, role: "user", text: created.content, time: created.createdAt.slice(-5) || nowTime() },
        ]);
        return;
      }
    } catch {
      /* fallback below */
    }
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text: clean, time: nowTime() }]);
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
          <div className="glass support-input-bar">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={L("输入你想咨询的问题...", "Type a message...", "Nhập câu hỏi của bạn...")}
            />
            <button
              type="submit"
              className="support-send-btn pressable"
              aria-label={L("发送", "Send", "Gửi")}
              disabled={!input.trim()}
            >
              <Icon name="send" size={16} />
            </button>
          </div>
        </form>
      }
    >
      <header className="toolbar" style={{ marginBottom: 12 }}>
        <IconButton name="back" label={t("common.back")} onClick={() => navigate(-1)} />
        <div className="support-head-title">
          <strong>{L("在线客服", "Studio Support", "Hỗ trợ trực tuyến")}</strong>
          <span>
            <i className="support-online-dot" />
            {L("在线", "Online", "Trực tuyến")}
          </span>
        </div>
        <span style={{ width: 44 }} />
      </header>

      {product ? (
        <button
          type="button"
          className="glass support-product-card pressable"
          onClick={() => navigate(`/product/${product.id}`)}
        >
          {product.image ? <img src={product.image} alt={productText(product, "name")} /> : null}
          <div className="support-product-meta">
            <span className="support-product-tag">{L("当前咨询商品", "Inquiring about", "Sản phẩm đang hỏi")}</span>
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

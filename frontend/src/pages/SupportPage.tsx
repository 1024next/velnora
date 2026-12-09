import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { IconButton, Screen } from "../components/ui";
import { useI18n } from "../lib/i18n";
import type { Product } from "../types/shop";

interface ChatMessage {
  id: string;
  role: "agent" | "user";
  text: string;
  time: string;
}

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function SupportPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { locale, t, productText } = useI18n();
  const product = (location.state as { product?: Product } | null)?.product;

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "agent",
      text:
        locale === "en"
          ? "Hi! Welcome to Velnora Studio Support. How can I help you today?"
          : "你好，欢迎来到 Velnora 工作室客服。请问有什么可以帮到你？",
      time: nowTime(),
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  const quickQuestions =
    locale === "en"
      ? ["When will my order ship?", "Return & exchange policy", "Gift wrapping options", "Studio hours"]
      : ["什么时候发货？", "退换货怎么处理？", "支持礼盒包装吗？", "线下门店营业时间"];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  function replyFor(question: string): string {
    const q = question.toLowerCase();
    if (q.includes("发") || q.includes("ship") || q.includes("物流")) {
      return locale === "en"
        ? "Orders placed before 16:00 ship the next day directly from our Hangzhou studio."
        : "每日 16:00 前下单，次日由杭州工作室现货发出，发出后可在「我的订单」查看进度。";
    }
    if (q.includes("退") || q.includes("换") || q.includes("return") || q.includes("破损")) {
      return locale === "en"
        ? "Unopened items can be returned within 7 days. Any transit damage is replaced free of charge."
        : "支持 7 天无理由退换（未拆封不影响二次销售）；若运输途中出现破损，拍照联系我们免费补发。";
    }
    if (q.includes("礼盒") || q.includes("包装") || q.includes("gift")) {
      return locale === "en"
        ? "Yes! Leave a note at checkout and we will include a complimentary studio gift card and ribbon wrap."
        : "支持免费礼盒与丝带包装，结算时在「订单备注」里写明即可，还可附赠手写卡片。";
    }
    if (q.includes("门店") || q.includes("时间") || q.includes("hours")) {
      return locale === "en"
        ? "Our Hangzhou studio is open Tue–Sun, 11:00–19:00 at 188 Tianmushan Rd, Xihu District."
        : "杭州线下门店地址：西湖区天目山路 188 号，营业时间为周二至周日 11:00–19:00。";
    }
    return locale === "en"
      ? "Thanks for your message! Our studio team has received it and will reply shortly."
      : "收到你的消息了，工作室客服正在为你核实，稍后会第一时间回复你。";
  }

  function send(text: string) {
    const clean = text.trim();
    if (!clean) return;
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", text: clean, time: nowTime() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    window.setTimeout(() => {
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "agent",
        text: replyFor(clean),
        time: nowTime(),
      };
      setMessages((prev) => [...prev, botMsg]);
    }, 320);
  }

  return (
    <Screen
      tone="quiet"
      variant="list"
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
              placeholder={locale === "en" ? "Type a message..." : "输入你想咨询的问题..."}
            />
            <button
              type="submit"
              className="support-send-btn pressable"
              aria-label={locale === "en" ? "Send" : "发送"}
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
          <strong>{locale === "en" ? "Studio Support" : "在线客服"}</strong>
          <span>
            <i className="support-online-dot" />
            {locale === "en" ? "Online" : "在线"}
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
            <span className="support-product-tag">{locale === "en" ? "Inquiring about" : "当前咨询商品"}</span>
            <strong>{productText(product, "name")}</strong>
            <span>¥{product.price}</span>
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

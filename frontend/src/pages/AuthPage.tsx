import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { VelnoraMark } from "../components/Logo";
import { IconButton, LoadingMark, Screen } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

type AuthMode = "login" | "register";

export function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useI18n();
  const login = useShopStore((state) => state.login);
  const register = useShopStore((state) => state.register);

  const initialMode = (location.state as { mode?: AuthMode; from?: string } | null)?.mode ?? "login";
  const from = (location.state as { from?: string } | null)?.from ?? "/account";

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [phone, setPhone] = useState("");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError("");
  }

  function fillDemo() {
    setMode("login");
    setPhone("13800138000");
    setPassword("123456");
    setError("");
  }

  async function submit() {
    const cleanPhone = phone.trim();
    if (cleanPhone.replace(/\D/g, "").length < 6) {
      setError(t("auth.errPhone"));
      return;
    }
    if (password.length < 6) {
      setError(t("auth.errPwd"));
      return;
    }
    if (mode === "register" && password !== confirm) {
      setError(t("auth.errConfirm"));
      return;
    }

    setPending(true);
    setError("");
    try {
      if (mode === "login") {
        await login(cleanPhone, password);
      } else {
        await register(cleanPhone, password, nickname.trim());
      }
      navigate(from, { replace: true });
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : "";
      setError(msg || (mode === "login" ? t("auth.login") : t("auth.register")));
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen tone="quiet" variant="list" pcWidth="narrow">
      <header className="toolbar notice-toolbar">
        <IconButton name="back" label={t("common.back")} onClick={() => navigate(-1)} />
      </header>

      <div className="auth-header">
        <span className="auth-brand">
          <VelnoraMark size={28} />
          <span>VELNORA</span>
        </span>
        <h1 className="auth-title">{mode === "login" ? t("auth.welcome") : t("auth.create")}</h1>
        <p className="auth-subtitle">
          {mode === "login" ? t("auth.loginSub") : t("auth.registerSub")}
        </p>
      </div>

      <form
        className="glass auth-card"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="segment" role="tablist" aria-label={t("auth.login")}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={mode === "login" ? "active" : undefined}
            onClick={() => switchMode("login")}
          >
            {t("auth.login")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            className={mode === "register" ? "active" : undefined}
            onClick={() => switchMode("register")}
          >
            {t("auth.register")}
          </button>
        </div>

        <div className="auth-fields">
          <label className="auth-input-group">
            <span className="auth-input-label">{t("auth.phone")}</span>
            <span className="auth-input-box">
              <Icon name="phone" size={18} />
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t("auth.phonePlaceholder")}
              />
            </span>
          </label>

          {mode === "register" ? (
            <label className="auth-input-group">
              <span className="auth-input-label">{t("auth.nickname")}</span>
              <span className="auth-input-box">
                <Icon name="person" size={18} />
                <input
                  type="text"
                  autoComplete="nickname"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder={t("auth.nicknamePlaceholder")}
                />
              </span>
            </label>
          ) : null}

          <label className="auth-input-group">
            <span className="auth-input-label">{t("auth.password")}</span>
            <span className="auth-input-box">
              <Icon name="lock" size={18} />
              <input
                type={showPwd ? "text" : "password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("auth.passwordPlaceholder")}
              />
              <button
                type="button"
                className="auth-eye-btn"
                aria-label={showPwd ? "Hide password" : "Show password"}
                onClick={() => setShowPwd((v) => !v)}
              >
                <Icon name={showPwd ? "eyeOff" : "eye"} size={17} />
              </button>
            </span>
          </label>

          {mode === "register" ? (
            <label className="auth-input-group">
              <span className="auth-input-label">{t("auth.confirm")}</span>
              <span className="auth-input-box">
                <Icon name="lock" size={18} />
                <input
                  type={showPwd ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder={t("auth.confirmPlaceholder")}
                />
              </span>
            </label>
          ) : null}
        </div>

        {error ? <p className="auth-error">{error}</p> : null}

        <button type="submit" className="auth-submit pressable" disabled={pending} aria-busy={pending}>
          {pending ? <LoadingMark /> : null}
          {pending
            ? mode === "login"
              ? t("auth.loggingIn")
              : t("auth.registering")
            : mode === "login"
              ? t("auth.submitLogin")
              : t("auth.submitRegister")}
        </button>
      </form>

      <div className="auth-footer">
        {mode === "login" ? (
          <button type="button" className="auth-demo-btn pressable" onClick={fillDemo}>
            {t("auth.demoFill")}
          </button>
        ) : null}
        <p className="auth-switch-hint">
          {mode === "login" ? t("auth.noAccount") : t("auth.hasAccount")}
          <button type="button" onClick={() => switchMode(mode === "login" ? "register" : "login")}>
            {mode === "login" ? t("auth.goRegister") : t("auth.goLogin")}
          </button>
        </p>
      </div>
    </Screen>
  );
}

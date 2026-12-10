import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { Sheet } from "./ui";
import { useI18n } from "../lib/i18n";
import { takePwaInstallPrompt } from "../lib/pwa";

export function PwaInstallRow() {
  const { L } = useI18n();
  const [installed, setInstalled] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

    const onInstalled = () => {
      setInstalled(true);
    };
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (installed) return;
    const promptEvent = takePwaInstallPrompt();
    if (!promptEvent) {
      setHelpOpen(true);
      return;
    }
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
    } catch {
      setHelpOpen(true);
    } finally {
    }
  }

  return (
    <>
      <button type="button" className="glass single pressable" onClick={() => void install()} disabled={installed}>
        <span className="row-icon"><Icon name={installed ? "check" : "sparkles"} size={20} /></span>
        <span className="row-text">
          <span className="row-title">{installed ? L("已安装 Velnora", "Velnora is installed", "Đã cài Velnora") : L("安装 Velnora", "Install Velnora", "Cài đặt Velnora")}</span>
          <span className="row-sub">{installed ? L("从主屏幕快速打开", "Open it from your home screen", "Mở nhanh từ màn hình chính") : L("添加到主屏幕，像应用一样打开", "Add to your home screen", "Thêm vào màn hình chính")}</span>
        </span>
        {!installed ? <Icon name="chevron" size={15} className="chevron" /> : null}
      </button>
      {helpOpen ? (
        <Sheet title={L("安装 Velnora", "Install Velnora", "Cài đặt Velnora")} onClose={() => setHelpOpen(false)}>
          <div className="sheet-hero">
            <p className="eyebrow">Velnora</p>
            <p className="statement">{L("添加到主屏幕", "Add to Home Screen", "Thêm vào màn hình chính")}</p>
            <p className="note">
              {isIOS
                ? L("在 Safari 中点底部的分享按钮，再选择「添加到主屏幕」。", "In Safari, tap Share, then choose “Add to Home Screen”.", "Trong Safari, nhấn Chia sẻ rồi chọn “Thêm vào màn hình chính”.")
                : L("打开浏览器菜单，选择「安装应用」或「添加到主屏幕」。", "Open your browser menu and choose “Install app” or “Add to Home Screen”.", "Mở menu trình duyệt rồi chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”.")}
            </p>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}

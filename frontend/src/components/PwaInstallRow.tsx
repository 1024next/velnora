import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { Sheet } from "./ui";
import { useI18n } from "../lib/i18n";
import { takePwaInstallPrompt } from "../lib/pwa";

export function PwaInstallRow() {
  const { t } = useI18n();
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
      <button type="button" className="glass account-link" onClick={() => void install()} disabled={installed}>
        <Icon name={installed ? "check" : "sparkles"} size={18} />
        <span>{installed ? t("pwa.copy.velnoraIsInstalled") : t("pwa.copy.installVelnora")}</span>
        {!installed ? <Icon name="chevron" size={14} className="chevron" /> : null}
      </button>
      {helpOpen ? (
        <Sheet title={t("pwa.copy.installVelnora")} onClose={() => setHelpOpen(false)}>
          <div className="sheet-hero">
            <p className="eyebrow">Velnora</p>
            <p className="statement">{t("pwa.copy.addToHomeScreen")}</p>
            <p className="note">
              {isIOS
                ? t("pwa.copy.inSafariTapShareThen")
                : t("pwa.copy.openYourBrowserMenuAnd")}
            </p>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}

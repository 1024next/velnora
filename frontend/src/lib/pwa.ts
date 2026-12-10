export interface PwaInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let deferredPrompt: PwaInstallPromptEvent | null = null;

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as PwaInstallPromptEvent;
  });
}

export function takePwaInstallPrompt() {
  const prompt = deferredPrompt;
  deferredPrompt = null;
  return prompt;
}

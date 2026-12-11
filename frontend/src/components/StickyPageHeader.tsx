import type { ReactNode } from "react";
import { IconButton } from "./ui";

export type PageTone = "quiet" | "scenic" | "warm";

interface StickyPageHeaderProps {
  title: ReactNode;
  onBack: () => void;
  backLabel: string;
  tone?: PageTone;
  subtitle?: ReactNode;
  right?: ReactNode;
  className?: string;
}

export function StickyPageHeader({
  title,
  onBack,
  backLabel,
  tone = "quiet",
  subtitle,
  right,
  className,
}: StickyPageHeaderProps) {
  return (
    <header className={`page-sticky-header tone-${tone}${className ? ` ${className}` : ""}`}>
      <IconButton name="back" label={backLabel} onClick={onBack} />
      <div className="page-sticky-header-copy">
        <h1>{title}</h1>
        {subtitle ? <div className="page-sticky-header-subtitle">{subtitle}</div> : null}
      </div>
      {right ? <div className="page-sticky-header-right">{right}</div> : null}
    </header>
  );
}

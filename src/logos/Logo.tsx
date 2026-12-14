"use client";

// Logos of Vietnamese banks, merchant brands and tech products (docs/LOGOS.md). The files are not in the JS
// bundle: an app copies the ones it shows into public/logos with `npx semi logos add`.
import React, { useEffect, useRef, useState } from "react";
import { cn } from "../../styles/utils";
import index from "../../logos/index.json";
import type { BankLogoName, BrandLogoName, TechLogoName } from "./names";

export type { BankLogoName, BrandLogoName, TechLogoName };
export type LogoName = BankLogoName | BrandLogoName | TechLogoName;
export type LogoKind = "bank" | "brand" | "tech";
export type LogoSize = "xs" | "sm" | "md" | "lg" | "xl";

/** Every logo id by kind, for pickers and lists. Names, colours and spellings: `@semi/ui/logos.json`. */
export const LOGO_NAMES = {
  bank: [...index.bankSvg, ...index.bankWebp].sort() as BankLogoName[],
  brand: index.brand as BrandLogoName[],
  tech: index.tech as TechLogoName[],
};

const FILES = new Map<string, { kind: LogoKind; file: string }>([
  ...index.bankSvg.map((id) => [id, { kind: "bank", file: `${id}.svg` }] as const),
  ...index.bankWebp.map((id) => [id, { kind: "bank", file: `${id}.webp` }] as const),
  ...index.brand.map((id) => [id, { kind: "brand", file: `${id}.webp` }] as const),
  ...index.tech.map((id) => [id, { kind: "tech", file: `${id}.svg` }] as const),
]);
const DARK = new Set<string>(index.dark);

// Next inlines NEXT_PUBLIC_* (set it for an app served under a base path); elsewhere there may be no `process`.
let base = "/logos";
try {
  base = process.env.NEXT_PUBLIC_SEMI_LOGOS || base;
} catch {}

/** Is this string (a bank code from the database, say) an id of the set? */
export function isLogoName(name: string): name is LogoName {
  return FILES.has(name);
}

/** The URL `<Logo>` loads, for places that take a URL (a chart, an email). `dark`: the version for dark grounds. */
export function logoSrc(name: LogoName, { dark = false }: { dark?: boolean } = {}): string {
  const file = FILES.get(name)?.file ?? `${name}.svg`;
  return `${base}/${dark && DARK.has(name) ? file.replace(".svg", "-dark.svg") : file}`;
}

const BOX: Record<LogoSize, string> = { xs: "h-5 w-5", sm: "h-6 w-6", md: "h-8 w-8", lg: "h-10 w-10", xl: "h-12 w-12" };
// Bank logos are wordmarks: a wider plate, the same for every bank so a list lines up.
const PLATE: Record<LogoSize, string> = { xs: "h-5 w-12.5", sm: "h-6 w-15", md: "h-8 w-20", lg: "h-10 w-25", xl: "h-12 w-30" };

function Img({ src, className, onFail }: { src: string; className: string; onFail: () => void }) {
  const ref = useRef<HTMLImageElement>(null);
  // An image that failed before hydration fired its error event with nobody listening.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) img.decode().catch(onFail);
  }, [src, onFail]);
  return <img ref={ref} src={src} alt="" loading="lazy" decoding="async" draggable={false} className={className} onError={onFail} />;
}

export function Logo({
  name,
  size = "md",
  title,
  className,
}: {
  /** The logo's id (`vcb`, `momo`, `react`): find it with `npx semi logos search <words>`. */
  name: LogoName;
  /** Height 20 / 24 / 32 / 40 / 48px; `xs` sits in a line of text (a sub line, a cell). A bank wordmark is 2.5 times as wide, the others are square. */
  size?: LogoSize;
  /** The accessible name. Pass it when no text beside the logo names the owner; else the logo is decorative. */
  title?: string;
  className?: string;
}) {
  const entry = FILES.get(name);
  const [failed, setFailed] = useState<string | null>(null);
  const fail = React.useCallback(() => setFailed(name), [name]);
  const missing = !entry || failed === name;

  useEffect(() => {
    if (!missing || process.env.NODE_ENV === "production") return;
    console.warn(entry ? `<Logo name="${name}">: ${logoSrc(name)} did not load. Run: npx semi logos add ${name}` : `<Logo name="${name}">: no such logo. Run: npx semi logos search ${name}`);
  }, [missing, entry, name]);

  const bank = entry?.kind === "bank";
  const dark = DARK.has(name);
  return (
    <span
      data-semi="Logo"
      data-logo={name}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      title={title}
      className={cn(
        "semi-logo inline-flex shrink-0 items-center justify-center overflow-hidden align-middle",
        bank ? PLATE[size] : BOX[size],
        // A bank's colours are drawn for white paper, so its plate is white in both themes.
        bank && !missing && "rounded-chip border border-line px-1 py-0.5",
        missing && "rounded-chip bg-field text-tag font-semibold text-muted",
        className,
      )}
      style={bank && !missing ? { backgroundColor: "white" } : undefined}
    >
      {missing ? (
        String(name).slice(0, 2).toUpperCase()
      ) : (
        <>
          <Img src={logoSrc(name)} onFail={fail} className={cn("h-full w-full object-contain", dark && "dark:hidden")} />
          {dark ? <Img src={logoSrc(name, { dark: true })} onFail={fail} className="hidden h-full w-full object-contain dark:block" /> : null}
        </>
      )}
    </span>
  );
}

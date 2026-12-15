"use client";

// A file that came with something (a mail, a message, a record): its name as a link, its size under it, a download
// button. The name opens and downloads; the button only downloads.
//   <ItemGroup label="Tệp đính kèm">
//     <Attachment name="hoa-don.pdf" size={182_400} href="/files/hoa-don.pdf" />
//   </ItemGroup>
import React from "react";
import { Button } from "./Button";
import { formatFileSize } from "./fileDropUtils";
import { Item } from "./Item";
import { useSemiLocale } from "./locale";
import { cn, FOCUS_RING } from "../styles/utils";

/** What a browser tab shows: a picture or a PDF. Never SVG, which runs its own scripts when opened. */
const VIEWABLE = /\.(png|jpe?g|gif|webp|avif|bmp|pdf)$/i;
const viewable = (name: string, type?: string) =>
  type ? type === "application/pdf" || (type.startsWith("image/") && type !== "image/svg+xml") : VIEWABLE.test(name);

/** Saved without leaving the page. A browser ignores `download` on another origin's file, which would only open it. */
const savable = (url: string) => /^(blob|data):/.test(url) || new URL(url, window.location.href).origin === window.location.origin;

function save(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  // should the browser show the file instead, the app stays
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.click();
}

export interface AttachmentProps {
  /** The file name: shown underlined (it can be pressed), and the name it is saved as. */
  name: string;
  /** Bytes (shown as "1.2 MB") or your own text; under the name. */
  size?: number | string;
  /** The file's URL (`blob:` works too; a `data:` URL only downloads, browsers block a tab on it). */
  href: string;
  /**
   * Where a download comes from when it is not `href`: a URL the server answers with `Content-Disposition: attachment`.
   * Needed for a file on another origin, which a browser otherwise only opens.
   */
  downloadHref?: string;
  /** MIME type; without it the name's extension tells. An image or a PDF also opens in a tab, other types only download. */
  type?: string;
  /** The name was pressed for a file that opens (an image, a PDF). */
  onOpen?: () => void;
  /** A download started, from the name or the button. */
  onDownload?: () => void;
  className?: string;
}

/**
 * One attachment row, in an `ItemGroup`. Pressing the name (or the row) downloads the file and, for an image or a PDF,
 * opens it in a new tab (a web page cannot open a saved file); the button only downloads.
 */
export function Attachment({ name, size, href, downloadHref, type, onOpen, onDownload, className }: AttachmentProps) {
  const t = useSemiLocale();
  // (a browser blocks a tab on a `data:` URL: that one only downloads)
  const opens = viewable(name, type) && !href.startsWith("data:");
  const image = opens && !(type ? type === "application/pdf" : /\.pdf$/i.test(name));
  const download = () => {
    const url = downloadHref ?? href;
    save(url, name);
    onDownload?.();
  };
  return (
    <Item
      data-semi="Attachment"
      className={className}
      icon={image ? "image" : "file"}
      title={
        <a
          href={opens ? href : (downloadHref ?? href)}
          target="_blank"
          rel="noopener noreferrer"
          download={opens ? undefined : name}
          onClick={(e) => {
            if (e.defaultPrevented) return;
            if (!opens) return onDownload?.();
            onOpen?.();
            // the link opens the tab; the file is saved beside it where the browser can, without a second tab
            if (downloadHref || savable(href)) download();
          }}
          // the whole row opens it: a 44px target, the button stays above
          className={cn("underline underline-offset-2 rounded-chip after:absolute active:opacity-70 transition-hover after:inset-0", FOCUS_RING)}
        >
          {name}
        </a>
      }
      description={typeof size === "number" ? formatFileSize(size) : size}
      actions={<Button variant="ghost" iconOnly icon="download" aria-label={t.downloadFile(name)} onClick={download} />}
    />
  );
}

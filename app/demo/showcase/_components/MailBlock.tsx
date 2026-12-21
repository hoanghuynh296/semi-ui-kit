"use client";

import { Attachment, Badge, Button, Icon, ItemGroup } from "@semi/ui";
import { fileSize, type Attachment as MailFile } from "../_lib/email";

/** One mail, read as a document from the top, never a bubble: sender, recipients, the text, its files. */
export function MailBlock({
  heading,
  from,
  to,
  cc,
  text,
  files = [],
  status,
  onRetry,
}: {
  /** Sender and time, for a thread of several mails: one mail says them under its subject. */
  heading?: string;
  from: string;
  to: string;
  cc?: string;
  text: string;
  files?: MailFile[];
  /** The shop's mail on its way, or not gone. */
  status?: "sending" | "failed";
  onRetry?: () => void;
}) {
  return (
    <article className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="text-chrome text-muted wrap-anywhere">
        {heading && <h3 className="text-ui font-medium text-strong">{heading}</h3>}
        <p>Từ: {from}</p>
        <p>Đến: {to}</p>
        {cc && <p>Cc: {cc}</p>}
      </div>
      <p className="text-ui text-body whitespace-pre-wrap wrap-anywhere">{text}</p>
      {files.length > 0 && (
        <ItemGroup label="Tệp đính kèm">
          {files.map((f) => (
            // the demo keeps names and sizes only: the download is a placeholder file under that name
            <Attachment key={f.name} name={f.name} size={fileSize(f.size)} href={`data:text/plain;charset=utf-8,${encodeURIComponent(f.name)}`} />
          ))}
        </ItemGroup>
      )}
      {status === "sending" && (
        <p role="status" className="text-chrome text-muted">
          Đang gửi…
        </p>
      )}
      {status === "failed" && (
        <div role="status" className="flex flex-wrap items-center gap-2">
          <Badge tone="rose" icon="alert">
            Chưa gửi được
          </Badge>
          <Button size="sm" icon="refresh" onClick={onRetry}>
            Gửi lại
          </Button>
        </div>
      )}
    </article>
  );
}

/** A mail started and not sent, said on its thread: "Trả lời" goes on with it. */
export function DraftNote() {
  return (
    <p className="flex items-center gap-2 p-4 text-chrome text-muted sm:px-5">
      <Icon name="fileText" size="sm" />
      Thư nháp chưa gửi: bấm Trả lời để viết tiếp
    </p>
  );
}

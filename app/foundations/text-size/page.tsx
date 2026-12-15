import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconSize } from "../../../src/Icon";
import { PageTitle } from "../../../src/PageTitle";
import { Table, THead, TBody, TR, TH, TD } from "../../../src/Table";
import { CARD, SECTION_HEAD, SECTION_TITLE } from "../../../styles/surfaces";
import { FOCUS_RING } from "../../../styles/utils";
import { FOUNDATIONS } from "../../../site/foundations.generated";

export const metadata: Metadata = {
  title: "Text size — Semi Design System",
  description: "The type scale and the icon sizes under data-text-size dense (the default from 1.6.0), standard and legacy (the v1.4.0 sizes), on desktop and on touch.",
};

const COLUMNS = [
  { id: undefined, title: "Không đặt gì", note: "= dense, mặc định từ 1.6.0" },
  { id: "dense", title: "dense", note: 'data-text-size="dense"' },
  { id: "standard", title: "standard", note: 'data-text-size="standard"' },
];

export default function TextSizePage() {
  const { rows, touch } = FOUNDATIONS.textSize;
  const { icons } = FOUNDATIONS;
  return (
    <>
      <div className="space-y-3">
        <PageTitle title="Cỡ chữ của sản phẩm" />
        <p className="text-ui text-muted max-w-3xl">
          <code className="text-body">data-text-size</code> trên <code className="text-body">&lt;html&gt;</code> (và <code className="text-body">&quot;textSize&quot;</code> trong{" "}
          <code className="text-body">semi-lint.json</code>): <code className="text-body">dense</code> hoặc <code className="text-body">standard</code>. Từ 1.6.0 không đặt gì là{" "}
          <code className="text-body">dense</code>; muốn giữ cỡ 1.4.0 thì đặt <code className="text-body">legacy</code>, chỉ trên <code className="text-body">&lt;html&gt;</code> server
          render (đặt sau khi tải thì trang hiện dense trước). Cảm ứng là{" "}
          <code className="text-body">{touch}</code>. Về{" "}
          <Link href="/foundations/" className={`text-strong underline underline-offset-2 rounded-chip active:opacity-70 transition-hover ${FOCUS_RING}`}>
            Foundations
          </Link>
          .
        </p>
      </div>

      <section id="values" className="space-y-4">
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>Giá trị</h2>
          <span className="text-ui text-muted">Cỡ / chiều cao dòng, px (phát hành bằng rem)</span>
        </div>
        <Table>
          <THead>
            <TR>
              <TH>Token</TH>
              <TH>legacy (1.4.0)</TH>
              <TH>Desktop</TH>
              <TH>Cảm ứng, dense</TH>
              <TH>Cảm ứng, standard</TH>
            </TR>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.cls}>
                <TD>
                  <code className="text-body">{r.cls}</code>
                </TD>
                <TD className="tabular-nums whitespace-nowrap">{r.today}</TD>
                <TD className="tabular-nums whitespace-nowrap">{r.desktop}</TD>
                <TD className="tabular-nums whitespace-nowrap">{r.dense}</TD>
                <TD className="tabular-nums whitespace-nowrap">{r.standard}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
        <p className="text-ui text-muted max-w-3xl">
          Mật độ <code className="text-body">compact</code>: trên desktop <code className="text-body">text-ui</code> 14 / 22 và <code className="text-body">text-lead</code> 15 / 24; trên cảm ứng giữ đúng bảng. Thang{" "}
          <code className="text-body">contrast</code> giữ tiêu đề lớn của nó, không nhỏ hơn bảng.
        </p>
      </section>

      <section id="live" className="space-y-4">
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>Trên thiết bị này</h2>
          <span className="text-ui text-muted">Mỗi cột là một wrapper</span>
        </div>
        <div className="grid gap-group lg:grid-cols-3">
          {COLUMNS.map((c) => (
            // A specimen shows every size on purpose.
            <div key={c.title} data-text-size={c.id} data-density-skip="type scale specimen" className={`${CARD} p-card space-y-3 min-w-0`}>
              <div>
                <h3 className="text-lead font-medium text-strong">{c.title}</h3>
                <p className="text-chrome text-muted">{c.note}</p>
              </div>
              {rows.map((r) => (
                <div key={r.cls} className="min-w-0">
                  <div className="text-chrome text-muted">{r.cls}</div>
                  <div data-specimen={r.cls} className={`${r.cls} text-strong break-words`}>
                    Ưu đãi Ẩn Ỗ 12.450 ₫
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="text-ui text-muted max-w-3xl">
          Lớp phủ (dialog, menu, popover, toast) được gắn vào <code className="text-body">&lt;body&gt;</code> nên theo <code className="text-body">&lt;html&gt;</code>, không theo wrapper quanh nút mở nó.
        </p>
      </section>

      <section id="icons" className="space-y-4">
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>Icon theo vai trò</h2>
          <span className="text-ui text-muted">Cạnh icon, px; nét trong ô 24</span>
        </div>
        <Table>
          <THead>
            <TR>
              <TH>Vai trò</TH>
              <TH>legacy (1.4.0)</TH>
              <TH>Desktop</TH>
              <TH>Cảm ứng, dense</TH>
              <TH>Cảm ứng, standard</TH>
              <TH>Nét</TH>
            </TR>
          </THead>
          <TBody>
            {icons.map((r) => (
              <TR key={r.cls}>
                <TD>
                  <code className="text-body whitespace-nowrap">{r.cls}</code>
                </TD>
                <TD className="tabular-nums whitespace-nowrap">{r.unset}</TD>
                <TD className="tabular-nums whitespace-nowrap">{r.desktop}</TD>
                <TD className="tabular-nums whitespace-nowrap">{r.dense}</TD>
                <TD className="tabular-nums whitespace-nowrap">{r.standard}</TD>
                <TD className="tabular-nums whitespace-nowrap">{r.stroke}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
        <div className="grid gap-group lg:grid-cols-3">
          {COLUMNS.map((c) => (
            <div key={c.title} data-text-size={c.id} data-icon-column={c.title} className={`${CARD} p-card space-y-3 min-w-0`}>
              <h3 className="text-lead font-medium text-strong">{c.title}</h3>
              <ul className="space-y-2">
                {icons.map((r) => (
                  <li key={r.cls} className="flex items-center gap-3 min-w-0">
                    <span className="w-8 flex justify-center shrink-0">
                      <Icon name="printer" size={r.cls.slice(5) as IconSize} className="text-strong" />
                    </span>
                    <span className="text-ui text-muted min-w-0">{r.cls}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="text-ui text-muted max-w-3xl">
          Icon theo chữ đứng cạnh: <code className="text-body">&lt;Icon size&gt;</code> nhận vai trò, không viết <code className="text-body">w-* h-*</code> hay <code className="text-body">strokeWidth</code>. Nút chỉ có icon trên một thanh là{" "}
          <code className="text-body">lg</code>, thao tác trong nội dung là <code className="text-body">md</code>. Dưới <code className="text-body">legacy</code> nét luôn là 1.75; khi có cỡ chữ (không đặt gì cũng vậy), mật độ không đổi cỡ icon.
        </p>
      </section>
    </>
  );
}

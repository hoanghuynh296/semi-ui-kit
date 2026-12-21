import Link from "next/link";
import list from "../examples/list.generated.json";
import pkg from "../package.json";
import { PageTitle } from "../src/PageTitle";
import { Icon, ICONS, type IconName } from "../src/Icon";
import { CARD, CARD_HOVER, SECTION_HEAD, SECTION_TITLE } from "../styles/surfaces";
import { CodeBlock } from "../site/CodeBlock";
import { FOCUS_RING } from "../styles/utils";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const ICON_COUNT = Object.keys(ICONS).length;

const AGENT_FILES: { href: string; title: string; text: string }[] = [
  { href: `${BASE}/llms.txt`, title: "llms.txt", text: "Mục lục cho agent: mọi trang và bản markdown của nó." },
  { href: `${BASE}/llms-full.txt`, title: "llms-full.txt", text: "Toàn bộ luật và mọi trang component trong một file." },
  { href: `${BASE}/docs/components/README.md`, title: "docs/components", text: "Mỗi component một file .md: khi nào dùng, dùng gì thay thế, ví dụ, API." },
  { href: `${BASE}/components.json`, title: "components.json", text: "Mọi export với prop, mô tả và trang doc của nó." },
];

const START: { href: string; icon: IconName; title: string; text: string }[] = [
  { href: "/components/", icon: "grid", title: "Component", text: `${list.length} trang, ví dụ chạy thật, API sinh từ TypeScript.` },
  { href: "/foundations/", icon: "palette", title: "Foundations", text: "Token bề mặt, bậc chữ, hình khối và thang chữ cho cả hai theme." },
  { href: "/icons/", icon: "shapes", title: "Icons", text: `${ICON_COUNT} icon theo ngữ nghĩa, tìm theo tên hoặc ý định, bấm để copy.` },
];

const INSTALL = `npm install github:hoanghuynh296/semi-ui-kit#v${pkg.version}

# or let the agent do it: /semi-new-app (new app) · /semi-check (existing app)`;
const GLOBALS_CSS = `@import "tailwindcss";
@import "@semi/ui/tokens.css";
@import "@semi/ui/base.css";`;

export default function HomePage() {
  return (
    <>
      <div className="space-y-3">
        <PageTitle title="Semi Design System" />
        <p className="text-lead text-body max-w-3xl">
          Bộ kit gốc để làm phần mềm cho nhiều thương hiệu: component React (Next.js, Tailwind 4), token chạy cả sáng lẫn tối, một hình khối thống nhất và brand kit cho từng
          thương hiệu. Mọi thứ viết cho agent dùng trước: mỗi component có ví dụ là file thật, bảng API sinh từ code và bản markdown để đọc không cần chạy trang.
        </p>
      </div>

      <section className="grid gap-3 @2xl:grid-cols-3">
        {START.map((s) => (
          <Link key={s.href} href={s.href} className={`${CARD_HOVER} p-card space-y-2 outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid`}>
            <Icon name={s.icon} className="w-5 h-5 text-muted" />
            <div className="text-lead font-medium text-strong">{s.title}</div>
            <p className="text-ui text-muted">{s.text}</p>
          </Link>
        ))}
      </section>

      <section className="space-y-2">
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>Cài đặt</h2>
        </div>
        <div className="space-y-3">
          <CodeBlock code={INSTALL} language="bash" />
          <CodeBlock title="app/globals.css" code={GLOBALS_CSS} />
        </div>
      </section>

      <section className="space-y-2">
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>Cho agent</h2>
        </div>
        <div className={`${CARD} p-card space-y-3`}>
          <p className="text-ui text-body max-w-3xl">
            Agent đọc file, không cần mở trang: chọn component trong <code className="text-strong">docs/components/README.md</code>, đọc trang của nó, copy một
            ví dụ (import từ <code className="text-strong">@semi/ui</code>), rồi chạy <code className="text-strong">npx semi-lint</code>. Các file này cũng có
            trong <code className="text-strong">node_modules/@semi/ui</code> sau khi cài.
          </p>
          <div className="grid gap-2 @2xl:grid-cols-2">
            {AGENT_FILES.map((f) => (
              <a key={f.title} href={f.href} className={`rounded-control border border-line bg-field p-3 hover:border-line-hover active:bg-item-hover transition ${FOCUS_RING}`}>
                <div className="text-ui font-medium text-strong">{f.title}</div>
                <div className="text-ui text-muted">{f.text}</div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

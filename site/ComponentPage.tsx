"use client";

import React, { useState } from "react";
import { Badge } from "../src/Badge";
import { Button } from "../src/Button";
import { PageTitle } from "../src/PageTitle";
import { Table, TBody, TD, TH, THead, TR } from "../src/Table";
import { CARD, SECTION_HEAD, SECTION_TITLE } from "../styles/surfaces";
import { DOCS } from "../examples/registry.generated";
import { CodeBlock } from "./CodeBlock";
import { ExampleBlock } from "./ExampleBlock";

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <div className={SECTION_HEAD}>
      <h2 className={SECTION_TITLE}>{children}</h2>
    </div>
  );
}

/**
 * The page of one component doc, visuals first: the title and one line, live examples with their exact code, then the
 * full description, when to use it (and what instead), the import, the API from the TypeScript types, accessibility.
 * "Copy page" copies the agent markdown (its own order: docs/COMPONENT_DOCS.md).
 */
export function ComponentPage({
  id,
  markdownHref,
  framesBase,
}: {
  id: string;
  markdownHref?: string;
  /**
   * Base URL (with the site's base path) of a route that renders one example full screen at
   * `<framesBase>/<doc id>/<example file>/`: examples with `preview: "none"` are then previewed in an iframe of it.
   * Without it they are shown as code (brand previews).
   */
  framesBase?: string;
}) {
  const doc = DOCS.find((d) => d.id === id);
  const [copied, setCopied] = useState(false);
  if (!doc) return <p className="text-ui text-muted">Không có tài liệu “{id}”.</p>;
  const copyPage = () => {
    void navigator.clipboard?.writeText(doc.markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  // Live previews first: an example that can only be shown as code (no `framesBase`, as in brand books) goes last.
  const codeOnly = (ex: (typeof doc.examples)[number]) => Number(!framesBase && ex.preview === "none");
  const examples = [...doc.examples].sort((a, b) => codeOnly(a) - codeOnly(b));
  return (
    <article className="@container space-y-8" data-doc={doc.id}>
      {/* Visuals first (#422): only the title and one line stand above the first example. */}
      <header className="space-y-1">
        <PageTitle
          title={doc.title}
          className="mb-0!"
          actions={
            <Button size="sm" icon={copied ? "check" : "copy"} onClick={copyPage}>
              {copied ? "Đã copy" : "Copy page"}
            </Button>
          }
        />
        <p className="text-ui text-muted truncate">{doc.description}</p>
      </header>

      {/* No "Ví dụ" heading: each example is an h2, and a heading of its own would push the first preview down. */}
      <section className="space-y-6">
        {examples.map((ex, i) => (
          <ExampleBlock
            key={ex.file}
            id={doc.id}
            example={ex}
            previewFirst={i === 0}
            frameHref={framesBase && ex.preview === "none" ? `${framesBase}/${doc.id}/${ex.file}/` : undefined}
          />
        ))}
      </section>

      <section className="space-y-3">
        <Heading>Mô tả</Heading>
        <p className="text-lead text-body max-w-3xl">{doc.description}</p>
        <div className="flex flex-wrap items-center gap-2">
          {doc.components.map((c) => (
            <Badge key={c} tone="gray" size="sm">
              {c}
            </Badge>
          ))}
          {markdownHref && (
            <a href={markdownHref} className="ml-auto inline-flex items-center gap-1 text-ui font-medium text-strong active:opacity-70 transition-hover">
              {doc.id}.md
            </a>
          )}
        </div>
      </section>

      {(doc.when.length > 0 || doc.instead.length > 0) && (
        <section className="grid gap-3 @3xl:grid-cols-2">
          {doc.when.length > 0 && (
            <div className={`${CARD} p-card space-y-2`}>
              <Heading>Khi nào dùng</Heading>
              <ul className="space-y-1.5 text-ui text-body list-disc pl-5 break-words">
                {doc.when.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {doc.instead.length > 0 && (
            <div className={`${CARD} p-card space-y-2`}>
              <Heading>Dùng cái khác khi</Heading>
              <ul className="space-y-1.5 text-ui">
                {doc.instead.map((i) => (
                  <li key={i.need} className="flex flex-wrap gap-x-2">
                    <span className="text-body">{i.need}</span>
                    <span className="text-muted">→</span>
                    <span className="text-strong font-medium">{i.use}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {doc.imports && (
        <section className="space-y-2">
          <Heading>Import</Heading>
          <CodeBlock code={doc.imports} language="tsx" />
        </section>
      )}

      <section className="space-y-4">
        <Heading>API</Heading>
        {doc.api.map((a) => (
          <div key={a.name} className="space-y-2">
            <h3 className="text-lead font-medium text-strong font-mono">{a.name}</h3>
            {a.description && <p className="text-ui text-muted max-w-3xl">{a.description}</p>}
            {a.props.length ? (
              <div className={`${CARD} overflow-hidden`}>
                <Table>
                  <THead>
                    <TR>
                      <TH>Prop</TH>
                      <TH>Kiểu</TH>
                      <TH>Mặc định</TH>
                      <TH>Mô tả</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {a.props.map((p) => (
                      <TR key={p.name}>
                        <TD className="font-mono text-strong">
                          {p.name}
                          {p.required && <span className="text-danger-fg"> *</span>}
                        </TD>
                        <TD wrap className="font-mono text-ui text-body min-w-48 max-w-md">
                          {p.type}
                        </TD>
                        <TD className="font-mono text-ui text-muted">{p.default ?? ""}</TD>
                        <TD wrap className="text-ui text-body min-w-56">
                          {p.description}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
            ) : (
              <p className="text-ui text-muted">Không có prop riêng.</p>
            )}
          </div>
        ))}
      </section>

      {doc.a11y.length > 0 && (
        <section className="space-y-2">
          <Heading>Accessibility</Heading>
          <ul className="space-y-1.5 text-ui text-body list-disc pl-5 break-words">
            {doc.a11y.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>
      )}
      {doc.notes.length > 0 && (
        <section className="space-y-2">
          <Heading>Ghi chú</Heading>
          <ul className="space-y-1.5 text-ui text-body list-disc pl-5 break-words">
            {doc.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

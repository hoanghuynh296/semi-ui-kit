// Internal: the words of a page title, each in an overflow mask (`data-title-word`, `data-title-of` the whole title) the page enter
// lifts it out of (styles/base-global.css), only when the title's text changed (`data-title-still`, pageEnterCore.tsx). The words stay real text with the spaces between them: one heading for assistive technology.
// A title that is not a plain string is one piece (`data-title-piece`). Under a line clamp (`data-title-clamp` on the heading) the
// masks are plain inline text, so there is no lift: WebKit counts the line inside an inline-block (C-187).
import React from "react";

export function TitleWords({ title }: { title: React.ReactNode }) {
  if (typeof title !== "string") {
    return (
      <span data-title-piece="">
        <span>{title}</span>
      </span>
    );
  }
  const words = title.split(/(\s+)/);
  let w = 0;
  return (
    <>
      {words.map((part, i) =>
        part === "" ? null : /^\s+$/.test(part) ? (
          part
        ) : (
          <span key={i} data-title-word="" data-title-of={title} style={{ "--w": w++ } as React.CSSProperties}>
            <span>{part}</span>
          </span>
        ),
      )}
    </>
  );
}

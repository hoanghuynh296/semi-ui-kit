"use client";

// AI chat of the Semi Design System (docs/DESIGN_SYSTEM.md §14b), extracted from 3D Noobs Studio. UI only: the app keeps
// the messages, streams the answer and talks to the model; these parts draw it and report send / stop / retry.
//   <AIChat title="Trợ lý" shown={open} onClose={close} history={useChatHistory(`assistant:${user.id}`, store)}
//     onSend={ask} onStop={abort} onRetry={retry} empty={<ChatIntro title="…">…</ChatIntro>} />
// Or compose the parts: ChatPanel (floating window, or docked in a workspace) > ChatView (loading / setup / list) > ChatList + ChatComposer, with
// UserMessage, AssistantMessage, ChatError, ChatThinking, ChatIntro, ChatSuggestion inside.
// The app's own chat takes `history={useChatHistory(…)}` (chatHistory.ts) instead: a list of conversations, then one.
import React, { Suspense, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";
import { usePathname } from "next/navigation";
import { Icon, IconTile, type IconName } from "./Icon";
import { Button } from "./Button";
import { CustomSelect, type CustomSelectOption } from "./CustomSelect";
import { ExternalLink } from "./ExternalLink";
import { Markdown } from "./Markdown";
import { Skeleton } from "./Skeleton";
import { STATUS_ICON } from "./Toast";
import { type SemiName } from "./a11y";
import { useBottomClearance } from "./bottomClearance";
import type { ChatHistory } from "./chatHistory";
import { ChatHistoryList } from "./chatHistoryList";
import { dialogStack } from "./dialogStack";
import { useHistoryLayer } from "./historyLayer";
import { ChatFloat, focusChatFloat } from "./floatDock";
import { MESSAGE_SENT, useFollowEnd } from "./followEnd";
import type { HintTrigger } from "./HintTextarea";
import { useHintSuggestions } from "./hintSuggestions";
import { useKeyboardScreen } from "./keyboardScreen";
import { isPhone, subscribePhone } from "./phoneQuery";
import { isTouchDevice } from "./touch";
import { useSemiLocale } from "./locale";
import { JumpToLatest, MessageState, type MessageStatus } from "./messageParts";
import { MODAL_CLOSE, MODAL_HEAD, MODAL_TITLE } from "../styles/surfaces";
import { cn, FOCUS_RING, TOUCH_ROW } from "../styles/utils";

// ─── Classes ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** A tappable row in a chat (suggested request, follow-up choice, link): one look for all of them. */
export const CHAT_ROW = cn(
  "group w-full flex items-center gap-3 text-left active:bg-item-hover text-ui text-body hover:text-strong rounded-card bg-field hover:bg-raised border border-line hover:border-outline-line px-3 py-2.5 transition disabled:opacity-40 disabled:pointer-events-none",
  FOCUS_RING,
);
/** A small label chip in a chat (events, tags the AI understands). */
export const CHAT_CHIP = "text-ui text-body rounded-control bg-field border border-line px-2 py-1";
/** The scrolling message list. */
const CHAT_LIST = "flex-1 overflow-y-auto overscroll-contain px-4 py-4 flex flex-col gap-4 min-h-0";
/** The bar that holds the composer at the bottom of a chat (clear of the home indicator on phones). */
const COMPOSER_BAR = "p-3 border-t border-divider shrink-0";
const COMPOSER_PANEL = "relative max-sm:pb-[max(0.75rem,calc(env(safe-area-inset-bottom)-var(--semi-shell-inset,0px)))]";
/** `sticky`: a reply box that ends a scrolling view, above the tab bar and the home indicator. */
const COMPOSER_STICKY =
  "sticky bottom-[var(--semi-bottom-bar,0px)] z-sticky mt-auto bg-app max-md:pb-[var(--semi-bottom-pad,max(0.75rem,calc(env(safe-area-inset-bottom)-var(--semi-shell-inset,0px))))]";
/** The input box around the textarea and its buttons. */
const COMPOSER_BOX =
  "flex flex-col gap-1 bg-field border border-field-line rounded-card p-1 pl-2 focus-within:border-field-line-focus focus-within:bg-field-focus has-[textarea:focus-visible]:outline-solid has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-focus transition-colors min-w-0";
/** The question field: grows with the text up to 45% of the screen, then scrolls inside. */
const COMPOSER_FIELD =
  "flex-1 min-w-0 block resize-none max-h-[45dvh] overflow-y-auto bg-transparent px-1.5 py-1.5 pointer-coarse:max-sm:py-2.5 text-ui max-sm:text-input semi-touch:text-input text-strong placeholder:text-muted outline-none disabled:opacity-40";
const SMALL_ACTION = cn("w-7 h-7 semi-touch:size-(--semi-touch-target) rounded-control text-muted hover:text-strong motion-safe:active:scale-(--motion-press-icon) hover:bg-raised flex items-center justify-center transition shrink-0", FOCUS_RING);

// ─── Messages ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Small sparkles tile in front of every AI answer (pulses while it streams). */
export function ChatAvatar({ busy = false, icon = "sparkles" }: { busy?: boolean; icon?: IconName }) {
  return (
    <span data-semi="ChatAvatar" className={cn("w-6 h-6 rounded-full bg-item-selected text-strong flex items-center justify-center shrink-0", busy && "motion-safe:animate-pulse")}>
      <Icon name={icon} size="sm" />
    </span>
  );
}

/** "Đang suy nghĩ" (or what the AI is doing) with three bouncing dots, while no text has come yet. */
export function ChatThinking({ label }: { label?: string }) {
  const t = useSemiLocale();
  return (
    <span data-semi="ChatThinking" className="inline-flex items-center gap-1.5 text-ui text-muted h-6">
      {(label ?? t.chatThinking).replace(/…$/, "")}
      <span className="inline-flex gap-0.5" aria-hidden>
        {[0, 150, 300].map((d) => (
          <span key={d} className="w-1 h-1 rounded-full bg-muted motion-safe:animate-bounce" style={{ animationDelay: `${d}ms` }} />
        ))}
      </span>
    </span>
  );
}

/**
 * The user's message, right-aligned; long unbroken strings wrap. Its state is on it: `status="sending"`, `"failed"` with
 * `onRetry`, else `time`. `failed` is another thing: its answer failed (shown dimmed, not sent again).
 */
export function UserMessage({
  failed = false,
  status,
  time,
  onRetry,
  children,
}: {
  failed?: boolean;
  status?: MessageStatus;
  /** When it was sent, under the message. */
  time?: React.ReactNode;
  /** Sends a message that did not go (`status="failed"`) again. */
  onRetry?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div data-semi="UserMessage" data-message="" data-own="" className="self-end max-w-[85%] min-w-0 flex flex-col items-end gap-1">
      <div
        data-message-body=""
        className={cn(
          "max-w-full rounded-panel rounded-br-chip px-3 py-2 text-ui whitespace-pre-wrap wrap-anywhere border",
          failed ? "bg-field border-line text-muted" : "bg-item-selected border-outline-line text-strong",
        )}
      >
        {children}
      </div>
      <MessageState status={status} time={time} onRetry={onRetry} />
    </div>
  );
}

/** An AI answer, left-aligned behind the avatar. `actions` (copy, feedback) show under it once it is done. */
export function AssistantMessage({
  "data-semi": semi = "AssistantMessage",
  busy = false,
  actions,
  children,
}: {
  busy?: boolean;
  actions?: React.ReactNode;
  children: React.ReactNode;
} & SemiName) {
  return (
    <div data-semi={semi} data-message="" className="self-start w-full flex gap-2">
      <ChatAvatar busy={busy} />
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="text-ui text-body leading-relaxed wrap-anywhere">{children}</div>
        {actions && !busy && <div className="mt-1 -ml-1.5 flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** A failed answer (or an AI note in a warning tone), with an optional retry. */
export function ChatError({
  "data-semi": semi = "ChatError",
  tone = "danger",
  onRetry,
  children,
}: {
  tone?: "danger" | "warning";
  onRetry?: () => void;
  children: React.ReactNode;
} & SemiName) {
  const t = useSemiLocale();
  const s = STATUS_ICON[tone];
  return (
    <div data-semi={semi} data-message="" role={tone === "danger" ? "alert" : "status"} className="self-start flex gap-2 max-w-[96%]">
      <span className={cn("w-6 h-6 rounded-control border flex items-center justify-center shrink-0", s.surface, s.fg)}>
        <Icon name="alert" filled size="sm" />
      </span>
      <div className="min-w-0 flex flex-col items-start gap-1.5">
        {/* body colour like Alert: tone text on its tint misses AA on canvas in light mode */}
        <div className={cn("max-w-full text-ui text-body rounded-card px-3 py-2 wrap-anywhere border", s.surface)}>{children}</div>
        {onRetry && (
          <Button size="sm" variant="ghost" icon="refresh" onClick={onRetry}>
            {t.chatRetry}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Copies `text` (an answer, a code block); shows a check for a moment. */
export function ChatCopyButton({ text }: { text: string }) {
  const t = useSemiLocale();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(false), 1500);
    return () => clearTimeout(id);
  }, [done]);
  const label = done ? t.copied : t.copy;
  return (
    <button data-semi="ChatCopyButton"
      type="button"
      className={SMALL_ACTION}
      aria-label={label}
      title={label}
      onClick={() => {
        navigator.clipboard?.writeText(text).then(
          () => setDone(true),
          () => undefined,
        );
      }}
    >
      <Icon name={done ? "check" : "copy"} size="md" className="icon-unset-3.5" />
    </button>
  );
}

/** Icon, title and one line above an empty conversation. */
export function ChatIntro({ icon = "sparkles", title, children }: { icon?: IconName; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div data-semi="ChatIntro" className="flex flex-col items-center text-center gap-2.5 pt-2">
      <IconTile name={icon} tone="green" size="lg" />
      <div className="text-lead font-semibold text-strong tracking-tight">{title}</div>
      {children && <p className="text-ui text-muted max-w-[300px] leading-relaxed">{children}</p>}
    </div>
  );
}

/** One suggested request (a button), or with `href` a link to another site (opens outside the app). */
export function ChatSuggestion({
  icon = "sparkles",
  disabled,
  onClick,
  href,
  children,
}: {
  icon?: IconName;
  disabled?: boolean;
  onClick?: () => void;
  href?: string;
  children: React.ReactNode;
}) {
  const body = (
    <>
      <span className="w-7 h-7 rounded-control bg-item-selected text-strong flex items-center justify-center shrink-0">
        <Icon name={icon} size="md" />
      </span>
      <span className="flex-1 min-w-0 leading-relaxed">{children}</span>
      <Icon name={href ? "external" : "chevron"} size="sm" className="icon-unset-4 text-muted group-hover:text-strong transition shrink-0" />
    </>
  );
  if (href) {
    return (
      <ExternalLink data-semi="ChatSuggestion" href={href} className={CHAT_ROW}>
        {body}
      </ExternalLink>
    );
  }
  return (
    <button data-semi="ChatSuggestion" type="button" disabled={disabled} onClick={onClick} className={CHAT_ROW}>
      {body}
    </button>
  );
}

/** A column of ChatSuggestion rows, with an optional small heading. */
export function ChatSuggestions({ label, children }: { label?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div data-semi="ChatSuggestions" className="flex flex-col gap-2">
      {label && <div className="text-ui font-medium text-muted px-1">{label}</div>}
      {children}
    </div>
  );
}

// ─── List ────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The scrolling message list (role="log"). It opens at the newest message; after the user's own send it scrolls to that
 * message wherever they were; anything else is followed only while they are at the bottom: scrolled up to read, it stays
 * put and offers "jump to latest". Streamed tokens are not read out one by one; when `busy` ends the finished answer
 * (`announcement`, else "answer complete") is announced once. `empty` (only the intro / suggestions showing) keeps it
 * at the top so the intro is read from its start.
 */
export function ChatList({
  "data-semi": semi = "ChatList",
  busy = false,
  announcement,
  label,
  empty = false,
  children,
}: {
  busy?: boolean;
  announcement?: string;
  empty?: boolean;
  /** Accessible name of the log (the panel title). */
  label?: string;
  children: React.ReactNode;
} & SemiName) {
  const t = useSemiLocale();
  const ref = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState("");
  const wasBusy = useRef(busy);
  const emptyRef = useRef(empty);
  emptyRef.current = empty;
  const { away, onScroll, jump } = useFollowEnd(ref, { own: true, hold: emptyRef });

  useEffect(() => {
    if (wasBusy.current && !busy) setSaid(announcement?.trim() || t.chatAnswerDone);
    if (busy) setSaid("");
    wasBusy.current = busy;
  }, [busy, announcement, t.chatAnswerDone]);

  return (
    <div data-semi={semi} className="relative flex-1 min-h-0 flex flex-col">
      <div ref={ref} role="log" aria-live="off" aria-label={label} aria-busy={busy || undefined} onScroll={onScroll} className={CHAT_LIST}>
        {children}
      </div>
      {away && <JumpToLatest onClick={jump} className="bottom-3" />}
      <div className="sr-only" role="status" aria-live="polite">
        {said}
      </div>
    </div>
  );
}

// ─── Composer ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Grows the field with its text (up to COMPOSER_FIELD's limit), and again when the panel width re-wraps the lines. */
function useAutoGrow(ref: React.RefObject<HTMLTextAreaElement | null>, value: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      // measured with the row held: a field collapsed for a moment would let the messages' scroller clamp its position
      const row = el.parentElement;
      if (row) row.style.minHeight = `${row.offsetHeight}px`;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
      if (row) row.style.minHeight = "";
    };
    fit();
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return; // our own height change
      width = el.clientWidth;
      fit();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, value]);
}

/** The one action of an empty composer ("Soạn giúp"): it stands where send does until the user types. */
export interface ChatComposerAction {
  icon: IconName;
  /** Accessible name and tooltip. */
  label: string;
  /** Usually fills the field (the app sets `value`). */
  onClick: () => void;
  /** It is working (the AI is drafting): a spinner, clicks blocked. */
  loading?: boolean;
  disabled?: boolean;
}

/** A tap on a composer button keeps the field focused, so the keyboard stays and nothing moves under the finger. */
const keepKeyboard = (e: React.MouseEvent) => {
  if (isTouchDevice()) e.preventDefault();
};

/**
 * One box with the field and, inside it, send / stop: the composer of every chat and reply (a customer's message, a
 * ticket, a comment thread), not only of an AI chat; never a `Textarea` beside a button. Controlled: the caller keeps
 * the text (so it can fill it, e.g. from a suggestion). `emptyAction` takes send's place while the field is empty;
 * `triggers` add "/" snippets or "@" mentions; `toolbar` is a row under the field (model picker, attachments).
 *
 * A reply box under a thread is `sticky`, the last child of the scrolling view. On a phone with the keyboard up the
 * screen that holds the composer (modal, chat, record, AppShell) fits what stays visible: only the composer rises.
 *
 * Enter sends, Shift+Enter breaks the line, and Enter while an input method is composing (Vietnamese Telex / VNI, CJK)
 * only confirms the word. Focus returns to the field once the answer to a typed question is done (not after one the app
 * started itself: that would pop up the keyboard on a tablet).
 */
export function ChatComposer({
  value,
  onChange,
  onSend,
  busy = false,
  onStop,
  placeholder,
  ariaLabel,
  disabled = false,
  maxLength = 4000,
  rows = 1,
  inputRef,
  toolbar,
  emptyAction,
  triggers,
  sticky = false,
}: {
  value: string;
  onChange: (text: string) => void;
  /** Gets the trimmed text; the field is not cleared here. */
  onSend: (text: string) => void;
  busy?: boolean;
  /** Shown as a Stop button while `busy`. */
  onStop?: () => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  maxLength?: number;
  rows?: number;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  /** A row under the field, inside the box. */
  toolbar?: React.ReactNode;
  /** While the field is empty (and not `busy`), this stands where send does; typing swaps send back in. */
  emptyAction?: ChatComposerAction;
  /** "/" snippets, "@" mentions: the suggestion list of `HintTextarea`, opening above the box. Say it in `placeholder`. */
  triggers?: HintTrigger[];
  /** A reply box that ends a scrolling view (a reader, a record, a page): stays at its bottom, on the view's surface. */
  sticky?: boolean;
}) {
  const t = useSemiLocale();
  const ownRef = useRef<HTMLTextAreaElement>(null);
  const ref = inputRef ?? ownRef;
  const sent = useRef(false);
  useAutoGrow(ref, value);
  const formRef = useRef<HTMLFormElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const lift = useKeyboardScreen(formRef, { lift: sticky, nested: true });
  const hints = useHintSuggestions({ value, onChange, triggers: triggers ?? [], textareaRef: ref, anchorRef: boxRef, disabled, preferAbove: true });
  const hintId = useId();
  const stopping = busy && Boolean(onStop);
  const action = !busy && !value.trim() ? emptyAction : undefined;
  // the action leaves once the field has text: a keyboard user who pressed it goes on in the field
  const pressed = useRef(false);
  useLayoutEffect(() => {
    if (!value.trim() || !pressed.current) return;
    pressed.current = false;
    if (!document.activeElement || document.activeElement === document.body) ref.current?.focus();
  }, [value, ref]);

  useEffect(() => {
    if (!busy && sent.current) {
      sent.current = false;
      ref.current?.focus();
    }
  }, [busy, ref]);

  const submit = () => {
    const text = value.trim();
    if (!text || busy || disabled) return;
    sent.current = true;
    onSend(text);
    formRef.current?.dispatchEvent(new CustomEvent(MESSAGE_SENT, { bubbles: true }));
  };
  const hint = placeholder ?? t.chatPlaceholder;

  return (
    <form data-semi="ChatComposer"
      data-composer={sticky ? "sticky" : ""}
      ref={formRef}
      className={cn(COMPOSER_BAR, sticky ? COMPOSER_STICKY : COMPOSER_PANEL)}
      style={lift ? { bottom: lift } : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div ref={boxRef} data-field-frame="" className={COMPOSER_BOX}>
        <div className="flex items-end gap-2 min-w-0">
          <textarea
            ref={ref}
            value={value}
            rows={rows}
            maxLength={maxLength}
            disabled={disabled}
            data-autofocus
            aria-label={ariaLabel ?? hint}
            {...(triggers?.length ? { ...hints.aria, "aria-describedby": hintId } : undefined)}
            onChange={(e) => {
              onChange(e.target.value);
              hints.typed(e.target);
            }}
            onSelect={(e) => hints.readCaret(e.currentTarget)}
            onFocus={() => hints.setFocused(true)}
            onBlur={() => hints.setFocused(false)}
            onKeyDown={(e) => {
              hints.onKeyDown(e);
              if (e.defaultPrevented) return; // the suggestion list took it
              // keyCode 229: Safari reports the IME's confirming Enter with isComposing already false
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={hint}
            className={COMPOSER_FIELD}
          />
          {stopping ? (
            <Button key="stop" iconOnly icon="stop" aria-label={t.chatStop} onClick={onStop} onMouseDown={keepKeyboard} className="shrink-0" />
          ) : action ? (
            <Button
              key="action"
              iconOnly
              icon={action.icon}
              aria-label={action.label}
              loading={action.loading}
              disabled={disabled || action.disabled}
              onMouseDown={keepKeyboard}
              onClick={(e) => {
                pressed.current = document.activeElement === e.currentTarget;
                action.onClick();
              }}
              className="shrink-0"
            />
          ) : (
            <Button key="send" type="submit" variant="primary" iconOnly icon="send" aria-label={t.chatSend} disabled={busy || disabled || !value.trim()} onMouseDown={keepKeyboard} className="shrink-0" />
          )}
        </div>
        {toolbar && <div className="pl-1 pb-0.5 flex items-center gap-1.5 min-w-0 text-chrome text-muted">{toolbar}</div>}
      </div>
      {triggers?.length ? (
        <>
          <span id={hintId} className="sr-only">
            {triggers.map((tr) => `${t.hintType} ${tr.char} ${tr.hint}`).join(". ")}
          </span>
          {hints.list}
        </>
      ) : null}
    </form>
  );
}

// ─── Model picker ────────────────────────────────────────────────────────────────────────────────────────────────

/** A compact chip select under the composer field (provider, model, thinking effort). */
export const CHAT_PICK_CHIP = cn(
  "inline-flex items-center gap-1 h-6 pointer-coarse:max-sm:min-h-11 pointer-coarse:max-sm:min-w-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) px-2 rounded-full bg-field hover:bg-raised border border-line text-control font-medium text-body hover:text-strong transition min-w-0 max-w-[150px] truncate",
  FOCUS_RING,
);

/**
 * Provider, model and thinking-effort chips, like the model picker of the Claude / Gemini apps; pass it as the
 * composer `toolbar`. UI only: the app lists what is ready and remembers the pick. The provider chip shows only when
 * more than one provider is offered, as its logo (`icon`; the name is the tooltip and the label in the list); the
 * effort chip only when the model takes one. The chips stay usable while an answer streams (the pick applies to the
 * next question).
 */
export function ChatModelPicker({
  providers = [],
  provider,
  onProviderChange,
  models,
  model,
  onModelChange,
  efforts = [],
  effort,
  onEffortChange,
  disabled = false,
}: {
  /** Ready providers / profiles (Claude, OpenAI, a local server…): `icon` = its logo in the text colour. */
  providers?: CustomSelectOption[];
  provider?: string;
  onProviderChange?: (value: string) => void;
  /** The current provider's models (`title` e.g. "default of this provider"). */
  models: CustomSelectOption[];
  model: string;
  onModelChange: (value: string) => void;
  /** Thinking levels the current model takes (empty = no effort chip). */
  efforts?: CustomSelectOption[];
  effort?: string;
  onEffortChange?: (value: string) => void;
  disabled?: boolean;
}) {
  const t = useSemiLocale();
  return (
    <span data-semi="ChatModelPicker" className="inline-flex items-center gap-1 min-w-0 flex-wrap">
      {providers.length > 1 && provider !== undefined && onProviderChange && (
        <CustomSelect
          variant="bare"
          buttonClassName={CHAT_PICK_CHIP}
          value={provider}
          onChange={onProviderChange}
          options={providers}
          disabled={disabled}
          aria-label={t.chatProvider}
          title={t.chatProvider}
          iconsInList
          iconOnly
        />
      )}
      <CustomSelect
        variant="bare"
        buttonClassName={CHAT_PICK_CHIP}
        value={model}
        onChange={onModelChange}
        options={models}
        disabled={disabled}
        aria-label={`${t.chatModel}: ${models.find((m) => m.value === model)?.label ?? ""}`}
        title={t.chatModel}
      />
      {efforts.length > 0 && effort !== undefined && onEffortChange && (
        <CustomSelect
          variant="bare"
          buttonClassName={CHAT_PICK_CHIP}
          value={effort}
          onChange={onEffortChange}
          options={efforts}
          disabled={disabled}
          aria-label={`${t.chatEffort}: ${efforts.find((e) => e.value === effort)?.label ?? ""}`}
          title={t.chatEffort}
        />
      )}
    </span>
  );
}

// ─── View & panel ────────────────────────────────────────────────────────────────────────────────────────────────

/** Loading skeleton, `setup` (e.g. "AI is not set up" + a settings button) in place of the chat, or the list above the composer. */
export function ChatView({
  loading = false,
  setup,
  busy,
  announcement,
  label,
  empty,
  composer,
  children,
}: {
  loading?: boolean;
  setup?: React.ReactNode;
  busy?: boolean;
  announcement?: string;
  label?: string;
  /** Only the intro is showing (see ChatList). */
  empty?: boolean;
  composer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useSemiLocale();
  if (loading) {
    return (
      <div data-semi="ChatView" className="p-4 flex flex-col gap-3" role="status" aria-label={t.loading}>
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (setup) return <div data-semi="ChatView" className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col justify-center">{setup}</div>;
  return (
    <>
      <ChatList data-semi="ChatView" busy={busy} announcement={announcement} label={label} empty={empty}>
        {children}
      </ChatList>
      {composer}
    </>
  );
}

const subscribeWide = (cb: () => void) => {
  const q = window.matchMedia("(min-width: 40rem)");
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};
const isWide = () => window.matchMedia("(min-width: 40rem)").matches;

/** Height of the on-screen keyboard: iOS does not resize the layout viewport, so the panel lifts its bottom edge
 *  above the keyboard to keep the field in view instead of scrolling the page. */
function useKeyboardInset(active: boolean): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const update = () => {
      if (vv.scale > 1.01) return; // pinch zoom, not a keyboard
      setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    };
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [active]);
  return inset;
}

export const CHAT_PANEL_WIDTH = 380;
// where an open chat takes the whole screen (Tailwind's max-sm)
const COVERS = "(width < 40rem)";
function subscribeCovers(onChange: () => void) {
  const query = window.matchMedia?.(COVERS); // not in a test DOM
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}
/** Width of a minimised floating chat (from md; on phones it is a float button). */
const MIN_BAR = 256;
/** Between floating chats and the screen's edge (8px below `sm`). */
const DOCK_GAP = 16;

// The floating chats side by side, the first opened at the right edge. From `sm` their total width is published as
// `--semi-chat-dock` on <html>, so the toasts (bottom right) stand beside them.
let dock: { id: string; width: number }[] = [];
const dockListeners = new Set<() => void>();
const dockSubscribe = (cb: () => void) => {
  dockListeners.add(cb);
  return () => void dockListeners.delete(cb);
};
function setDock(next: typeof dock) {
  dock = next;
  const root = document.documentElement.style;
  if (dock.length && window.matchMedia("(min-width: 40rem)").matches) root.setProperty("--semi-chat-dock", `${dock.reduce((n, s) => n + s.width + 8, DOCK_GAP - 8)}px`);
  else root.removeProperty("--semi-chat-dock");
  dockListeners.forEach((cb) => cb());
}

/** Takes a place in the row of floating chats; returns the width of those to its right. */
function useDockSlot(active: boolean, width: number): number {
  const id = useId();
  useEffect(() => {
    if (!active) return;
    return () => setDock(dock.filter((s) => s.id !== id));
  }, [active, id]);
  useEffect(() => {
    if (!active) return;
    setDock(dock.some((s) => s.id === id) ? dock.map((s) => (s.id === id ? { id, width } : s)) : [...dock, { id, width }]);
  }, [active, id, width]);
  return useSyncExternalStore(
    dockSubscribe,
    () => {
      let before = 0;
      for (const s of dock) {
        if (s.id === id) break;
        before += s.width + 8;
      }
      return before;
    },
    () => 0,
  );
}

/** Tells a panel that belongs to the route `scope` whether the app is still on it or on one of its child routes. */
function ScopeWatch({ scope, onChange }: { scope: string; onChange: (inside: boolean) => void }) {
  const path = (usePathname() ?? "").replace(/\/+$/, "");
  const root = scope.replace(/\/+$/, "");
  const inside = path === root || path.startsWith(`${root}/`);
  useEffect(() => onChange(inside), [inside]);
  return null;
}
const MIN_WIDTH = 320;
const MAX_WIDTH = 900;
/** Room left for what is beside the panel (the workspace, the page under a modal). */
const KEEP_FREE = 240;

function clampWidth(w: number, el: HTMLElement | null): number {
  const room = (el?.offsetParent as HTMLElement | null)?.clientWidth || window.innerWidth;
  return Math.round(Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, room - KEEP_FREE, w)));
}

/** Focus for the level a chat with a history is on. A mouse goes to the field; a touch keeps the keyboard down (`rest`). */
function levelTarget(root: HTMLElement, rest: HTMLElement): HTMLElement {
  const list = root.querySelector<HTMLElement>("[data-chat-history]");
  const fine = window.matchMedia("(pointer: fine)").matches;
  if (list) return list.querySelector<HTMLElement>("[data-chat-current]") ?? list.querySelector<HTMLElement>("[data-chat-new]") ?? rest;
  return (fine ? root.querySelector<HTMLElement>("[data-autofocus]:not(:disabled)") : null) ?? rest;
}

/** Width from `sm` up, dragged on the left edge; double click = default; remembered under `storageKey` (null = not). */
function usePanelWidth(panelRef: React.RefObject<HTMLElement | null>, defaultWidth: number, storageKey: string | null) {
  const [width, setWidth] = useState(defaultWidth);
  const drag = useRef<{ x: number; w: number; cur: number } | null>(null);

  useEffect(() => {
    let saved = NaN;
    try {
      if (storageKey) saved = parseInt(localStorage.getItem(storageKey) || "", 10);
    } catch {}
    if (saved > 0) setWidth(clampWidth(saved, panelRef.current));
    const onResize = () => setWidth((w) => clampWidth(w, panelRef.current));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [panelRef, storageKey]);

  const save = (w: number) => {
    setWidth(w);
    try {
      if (storageKey) localStorage.setItem(storageKey, String(w));
    } catch {}
  };
  const setLive = (w: number) => panelRef.current?.style.setProperty("--semi-chat-w", `${w}px`);

  const handle = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      drag.current = { x: e.clientX, w: width, cur: width };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      document.body.classList.add("select-none");
      document.body.style.cursor = "col-resize";
      e.preventDefault();
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d) return;
      // Dragging the left edge to the left widens the panel; the DOM follows directly, the state is set once at the end
      d.cur = clampWidth(d.w - (e.clientX - d.x), panelRef.current);
      setLive(d.cur);
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d) return;
      drag.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      document.body.classList.remove("select-none");
      document.body.style.cursor = "";
      save(d.cur);
    },
    onDoubleClick: () => {
      const w = clampWidth(defaultWidth, panelRef.current);
      setLive(w);
      save(w);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const w = clampWidth(width + (e.key === "ArrowLeft" ? 24 : -24), panelRef.current);
      setLive(w);
      save(w);
    },
  };
  return [width, handle] as const;
}

/**
 * The panel an AI conversation is in. `placement="screen"` (default): a floating chat window at the bottom right, over
 * no page content but its own box: no dimmer, no focus trap, the page stays scrollable and clickable; it can be
 * closed, from md also minimised (a phone has × only), and stands clear of bottom bars and toasts. `"workspace"`:
 * docked inside the nearest positioned parent, beside the content (a tool's canvas). Phones get the full screen.
 * Minimised: its title bar at the bottom right; a window narrowed below md while minimised is a round float button with
 * its `icon` (named by `title`) instead.
 * With AppShell's `header.floatAction={{ …, opensChat: true }}` that one button stands for the app's chat (no `scope`).
 * Resizable from `sm` (remembered per `widthKey`); Escape (focus inside) and × close it.
 *
 * With `history` (`useChatHistory`, the app's own chat) it has two levels: the list of conversations, with "new
 * conversation" at its top, and a conversation (`children`), with a back button before the title. The title stays the
 * chat's name.
 *
 * Whose panel it is: an app-wide assistant is mounted once, in the app's shell or root layout (no `scope`): it stays on
 * every page with its messages. A page's own panel is mounted by that page, or with `scope="/orders/"` anywhere above
 * it: it shows on that route and its child routes, and closes (`onClose`) when the app navigates elsewhere.
 */
export function ChatPanel({
  "data-semi": semi = "ChatPanel",
  title,
  icon,
  placement = "screen",
  shown = true,
  onClose,
  scope,
  minimized: minimizedProp,
  onMinimizedChange,
  history: chats,
  onNewChat,
  newChatDisabled = false,
  actions,
  resizable = true,
  defaultWidth = CHAT_PANEL_WIDTH,
  widthKey = "semi-chat-panel-width",
  children,
}: {
  title: string;
  icon?: IconName;
  placement?: "workspace" | "screen";
  /** The route this panel belongs to (e.g. `"/orders/"`): shown there and on its child routes, closed on leaving. */
  scope?: string;
  /** Floating window only: minimised, to its title bar (controlled; leave out to let the panel keep it). */
  minimized?: boolean;
  onMinimizedChange?: (minimized: boolean) => void;
  /** false while the panel animates out. */
  shown?: boolean;
  /** Set your "open" to false. Its own ×, Escape and Back call it once the panel is out, or at the next press. */
  onClose: () => void;
  /** The app's chat: `useChatHistory()`. Adds the list of conversations and the back button to it. */
  history?: ChatHistory;
  /** A chat without `history` only: shows the "new chat" button (pass it only once there is a conversation). */
  onNewChat?: () => void;
  newChatDisabled?: boolean;
  /** Extra header buttons, before "new chat" and close. */
  actions?: React.ReactNode;
  resizable?: boolean;
  defaultWidth?: number;
  /** localStorage key of the width; null = do not remember. */
  widthKey?: string | null;
  /** Usually a ChatView. */
  children: React.ReactNode;
} & SemiName) {
  const t = useSemiLocale();
  const screen = placement === "screen";
  const panelRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const [mounted, setMounted] = useState(false);
  const [width, resizeHandle] = usePanelWidth(panelRef, defaultWidth, widthKey);
  const [ownMinimized, setOwnMinimized] = useState(false);
  const minimized = screen && (minimizedProp ?? ownMinimized);
  const setMinimized = (v: boolean) => {
    setOwnMinimized(v);
    onMinimizedChange?.(v);
  };
  const [inside, setInside] = useState(true);
  const visible = shown && inside;
  // kept mounted and never shown yet: nothing to slide out, only hidden
  const [wasShown, setWasShown] = useState(visible);
  if (visible && !wasShown) setWasShown(true);
  const wide = useSyncExternalStore(subscribeWide, isWide, () => true);
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  // minimised on a phone: a float button stands for the chat, and the window is only out of sight (draft, scroll, stream)
  const away = minimized && phone;
  const bar = minimized && !away;
  const listOpen = Boolean(chats?.listOpen);
  // the person changed the level (Safari does not focus a tapped button, so where focus is does not tell)
  const moved = useRef(false);
  const level = chats ? `${listOpen} ${chats.view}` : "";
  const lastLevel = useRef(level);
  const floatId = useId();
  const floating = screen && mounted && visible && !away;
  const barWidth = bar ? MIN_BAR : width;
  const beside = useDockSlot(floating, barWidth);
  const clear = useBottomClearance(panelRef, floating);
  const keyboardInset = useKeyboardInset(visible && !minimized);
  // a phone: the full-screen chat fits what the keyboard leaves visible, header included
  useKeyboardScreen(panelRef, { active: visible && !minimized });
  // opened from inside a modal: over it and usable there; a modal opened later covers the chat like the rest of the page
  const [raised, setRaised] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  // each time it comes on screen (a chat kept mounted too): over the modal it is opened from, and where focus returns.
  // `onScreen` follows `visible` by a render, so the focus moves in only once the panel is raised (a modal would take
  // it back from a panel it still covers).
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    setMounted(true);
    setOnScreen(visible);
    if (!visible) return;
    setRaised(dialogStack.some((d) => d.modal()));
    opener.current = document.activeElement as HTMLElement | null;
  }, [visible]);

  // focus goes to the field when the window opens or comes back (not on touch: that would pop up the keyboard)
  const wasMinimized = useRef(minimized);
  useEffect(() => {
    if (!screen || !mounted || !visible || !onScreen) return;
    const came = wasMinimized.current;
    wasMinimized.current = minimized;
    const root = panelRef.current;
    if (!root) return;
    if (minimized) {
      if (!came && root.contains(document.activeElement)) {
        if (isPhone()) focusChatFloat(floatId);
        else root.querySelector<HTMLElement>("[data-chat-expand]")?.focus();
      }
      return;
    }
    (window.matchMedia("(pointer: fine)").matches ? levelTarget(root, root) : root).focus({ preventScroll: true });
  }, [screen, mounted, visible, onScreen, minimized]);

  // list ⇄ conversation: what had focus is out of sight, so it goes to the other level
  useLayoutEffect(() => {
    if (lastLevel.current === level) return;
    lastLevel.current = level;
    const root = panelRef.current;
    const act = moved.current || root?.contains(document.activeElement);
    moved.current = false;
    if (root && act) levelTarget(root, root.querySelector<HTMLElement>("[data-chat-back], [data-chat-new]") ?? root).focus({ preventScroll: true });
  }, [level]);

  // the floating window slides down before the app hears of the close, so it may unmount the chat at once
  const [leaving, setLeaving] = useState(false);
  const closed = useRef(onClose);
  closed.current = onClose;
  // closed by a Back the browser already animated (the back swipe slid the page): gone at once, with no slide of ours
  const [quiet, setQuiet] = useState(false);
  if (visible && quiet) setQuiet(false);
  const close = (instant = false) => {
    if (instant) setQuiet(true);
    if (!screen || instant) {
      if (screen && panelRef.current?.contains(document.activeElement)) opener.current?.focus({ preventScroll: true });
      return onClose();
    }
    if (panelRef.current?.contains(document.activeElement)) opener.current?.focus({ preventScroll: true });
    setLeaving(true);
  };
  // while it covers the screen (below sm, not minimised) it blocks the page: Back closes it
  const covers = useSyncExternalStore(subscribeCovers, () => window.matchMedia?.(COVERS).matches ?? false, () => false);
  useHistoryLayer(covers && mounted && visible && !minimized && !leaving, (how) => close(how.instant));
  useEffect(() => {
    if (!leaving) return;
    let live = true;
    const done = () => {
      if (!live) return;
      live = false;
      closed.current();
      setLeaving(false);
    };
    // until then the app thinks the chat is open, and its "open the chat" would change nothing: a press anywhere first
    // tells it of the close (the panel takes none itself while leaving)
    const press = () => flushSync(done);
    window.addEventListener("click", press, true);
    void Promise.allSettled((panelRef.current?.getAnimations() ?? []).map((a) => a.finished)).then(done);
    return () => {
      live = false;
      window.removeEventListener("click", press, true);
    };
  }, [leaving]);
  // minimise and expand: the window grows out of its title bar and drops back into it, from the box it had before
  const box = useRef({ minimized, top: 0, left: 0, width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!screen || !el) return;
    const before = box.current;
    const read = () => ({ top: el.offsetTop, left: el.offsetLeft, width: el.offsetWidth, height: el.offsetHeight });
    if (before.minimized !== minimized && before.height && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = (r: ReturnType<typeof read>) => ({ top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px`, right: "auto", bottom: "auto" });
      const [length, ...curve] = getComputedStyle(el).getPropertyValue("--motion-disclosure").trim().split(" ");
      const ms = parseFloat(length) * (length.endsWith("ms") ? 1 : 1000); // built CSS says .3s
      el.animate?.([frame(before), frame(read())], { duration: ms || 0, easing: curve.join(" ") || "linear" });
    }
    box.current = { minimized, ...read() };
  });
  const onScope = (now: boolean) => {
    setInside(now);
    if (!now) onClose();
  };

  // phones: the whole screen, or the bar above the page's bottom bars; from `sm`: a window at the bottom right
  const place: React.CSSProperties = screen
    ? ({
        "--semi-chat-right": `${(wide ? DOCK_GAP : 8) + beside}px`,
        "--semi-chat-bottom": keyboardInset
          ? `${keyboardInset}px`
          : `calc(max(${clear}px, var(--semi-sheet-inset, 0px)) + ${wide ? DOCK_GAP : 8}px)`,
      } as React.CSSProperties)
    : keyboardInset
      ? { bottom: `max(0px, ${keyboardInset}px - var(--semi-shell-inset, 0px))` }
      : {};

  const panel = (
    <aside data-semi={semi}
      ref={panelRef}
      inert={!visible || leaving || away}
      tabIndex={screen ? -1 : undefined}
      role={screen ? "dialog" : "complementary"}
      data-minimized={minimized ? "" : undefined}
      data-semi-chat=""
      // open: a phone's float buttons stand back (src/floatDock.tsx)
      data-chat-open={visible && !leaving && !minimized ? "" : undefined}
      aria-labelledby={titleId}
      // Escape with focus inside closes the chat; a layer inside that handled it first (preventDefault) keeps it open
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      style={{ "--semi-chat-w": `${width}px`, "--semi-chat-bar": `${barWidth}px`, ...place } as React.CSSProperties}
      className={cn(
        "flex flex-col min-h-0 bg-panel border-line shadow-overlay overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus focus-visible:outline-solid",
        !screen && "absolute z-drawer sm:z-sticky top-0 right-0 bottom-0 w-full sm:w-(--semi-chat-w) sm:border-l",
        screen && cn("fixed", raised ? "z-dialog" : "z-drawer"),
        screen && !bar && "max-sm:inset-x-0 max-sm:top-0 max-sm:bottom-0 max-sm:pt-[env(safe-area-inset-top)] sm:right-[min(var(--semi-chat-right),calc(100vw-var(--semi-chat-w)-0.5rem))] sm:bottom-(--semi-chat-bottom) sm:w-(--semi-chat-w) sm:h-[min(36rem,calc(100dvh-var(--semi-chat-bottom)-4rem))] sm:border sm:rounded-panel",
        screen && bar && "right-(--semi-chat-right) bottom-(--semi-chat-bottom) w-(--semi-chat-bar) border rounded-panel",
        // the window comes up from the bottom edge; the docked panel from its side
        visible && !leaving ? (screen ? "semi-chat-in" : "slide-panel-in") : cn(wasShown && !quiet && (screen ? "semi-chat-out" : "slide-panel-out"), "pointer-events-none"),
        // hidden once it is out (not only transparent): off assistive tech, find-in-page and tests; with or without motion
        !visible && cn("invisible", wasShown && !quiet && "[transition:visibility_0s_linear_300ms]"),
        away && visible && "semi-chat-out pointer-events-none invisible [transition:visibility_0s_linear_300ms]",
      )}
    >
      {resizable && !bar && (
        <div
          {...resizeHandle}
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-valuenow={width}
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={MAX_WIDTH}
          aria-label={t.chatResize}
          title={t.chatResize}
          className="max-sm:hidden absolute inset-y-0 left-0 w-1.5 z-10 cursor-col-resize touch-none select-none group outline-none hover:bg-outline-line focus-visible:bg-focus active:bg-field-line-focus transition-hover"
        >
          <div className="absolute inset-y-0 -right-1.5 left-0 cursor-col-resize" />
          <div className="absolute top-1/2 left-0.5 -translate-y-1/2 w-3.5 h-9 rounded-full bg-field border border-line group-hover:border-strong flex items-center justify-center pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity shadow-float">
            <div className="flex flex-col gap-0.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="w-0.5 h-0.5 rounded-full bg-line-hover group-hover:bg-strong" />
              ))}
            </div>
          </div>
        </div>
      )}
      {/* the head of Drawer and Modal: title, then round controls */}
      <div className={cn(MODAL_HEAD, "relative !items-center [&_button]:rounded-full", bar ? "!p-2 !gap-1" : "border-b border-divider", TOUCH_ROW)}>
        {chats && !bar && !listOpen ? (
          <button
            type="button"
            data-chat-back=""
            onClick={() => {
              moved.current = true;
              chats.showList();
            }}
            className={MODAL_CLOSE}
            title={t.chatHistory}
            aria-label={t.chatHistory}
          >
            <Icon name="back" size="sm" className="icon-unset-4" />
          </button>
        ) : (
          icon && <Icon name={icon} size="md" className="text-muted shrink-0" />
        )}
        <h2 id={titleId} className={cn(MODAL_TITLE, "flex-1 min-w-0", bar ? "semi-marks truncate pl-2" : "semi-marks line-clamp-2")}>
          {title}
        </h2>
        {!bar && actions}
        {!bar && !chats && onNewChat && (
          <button type="button" onClick={onNewChat} disabled={newChatDisabled} className={cn(MODAL_CLOSE, "disabled:opacity-40 disabled:pointer-events-none")} title={t.chatNewChat} aria-label={t.chatNewChat}>
            <Icon name="plus" size="sm" className="icon-unset-4" />
          </button>
        )}
        {/* a phone's minimise would do what × does: not there */}
        {screen && !phone && (
          <button type="button" data-chat-expand="" onClick={() => setMinimized(!minimized)} className={MODAL_CLOSE} aria-expanded={!minimized} title={bar ? t.chatExpand : t.chatMinimize} aria-label={bar ? t.chatExpand : t.chatMinimize}>
            <Icon name={bar ? "chevronUp" : "minus"} size="sm" className="icon-unset-4" />
          </button>
        )}
        <button type="button" onClick={() => close()} className={MODAL_CLOSE} title={t.close} aria-label={t.close}>
          <Icon name="close" size="sm" className="icon-unset-4" />
        </button>
      </div>
      {/* kept while minimised: the draft, the scroll position and a streaming answer live on */}
      <div className={bar ? "hidden" : "contents"}>
        {chats ? (
          <div className="relative flex-1 min-h-0 flex flex-col">
            {/* stays laid out under the list: its scroll position and a streaming answer are where they were */}
            <div key={chats.view} inert={listOpen} className={cn("flex-1 min-h-0 flex flex-col", listOpen && "invisible")}>
              {children}
            </div>
            {listOpen && (
              <ChatHistoryList
                history={chats}
                onOpen={(id) => {
                  moved.current = true;
                  chats.open(id);
                }}
                onStart={() => {
                  moved.current = true;
                  chats.start();
                }}
              />
            )}
          </div>
        ) : (
          children
        )}
      </div>
    </aside>
  );

  const watch = scope !== undefined && (
    <Suspense fallback={null}>
      <ScopeWatch scope={scope} onChange={onScope} />
    </Suspense>
  );
  if (!screen)
    return (
      <>
        {watch}
        {inside && panel}
      </>
    );
  if (!mounted) return watch || null;
  // On <body> (a backdrop-filter above would otherwise be its containing block). Over a modal no event goes on to it:
  // React still bubbles portal events there, and its backdrop closes on any click.
  const stop = raised ? (e: React.SyntheticEvent) => e.stopPropagation() : undefined;
  return (
    <>
      {watch}
      {inside &&
        createPortal(
          <div data-semi={semi} data-control-size="regular" data-semi-floating={raised ? "" : undefined} role="presentation" onClick={stop} onMouseDown={stop} onPointerDown={stop} onTouchStart={stop} onKeyDown={stop}>
            {panel}
          </div>,
          document.body,
        )}
      {inside && visible && away && (
        <ChatFloat id={floatId} label={title} icon={icon ?? "sparkles"} appWide={scope === undefined} onRestore={() => setMinimized(false)} />
      )}
    </>
  );
}

// ─── Ready-made chat ─────────────────────────────────────────────────────────────────────────────────────────────

export interface ChatItem {
  /** Stable key (falls back to the index). */
  id?: string | number;
  role: "user" | "assistant";
  /** Plain text for the user, Markdown for the assistant (may grow while it streams). */
  content: string;
  /** The answer is still coming. */
  pending?: boolean;
  /** The answer failed: shown as ChatError with retry. */
  error?: string;
  /** User turn whose answer failed: shown dimmed. */
  failed?: boolean;
  /** A user turn on its way, or not sent (then `onRetry` sends it again): shown on the message, never a toast. */
  status?: MessageStatus;
  /** When the user turn was sent, under it. */
  time?: string;
  /**
   * When it was written (ms since 1970). `useChatHistory` sets it on what `send` adds and on an answer that stops being
   * `pending`; a product that keeps its own history items stores it too. The list of conversations shows the `at` of the
   * last message of each (a conversation none of whose messages has one shows the conversation's own `at`).
   */
  at?: number;
}

/** An answer as most chats show it: the error (with retry), the Markdown text with copy, or "thinking" while empty. */
export function ChatAnswer({ msg, onRetry, copyable = true }: { msg: ChatItem; onRetry?: () => void; copyable?: boolean }) {
  if (msg.error) return <ChatError data-semi="ChatAnswer" onRetry={onRetry}>{msg.error}</ChatError>;
  return (
    <AssistantMessage data-semi="ChatAnswer" busy={msg.pending} actions={copyable && msg.content ? <ChatCopyButton text={msg.content} /> : undefined}>
      {msg.content ? <Markdown text={msg.content} /> : msg.pending ? <ChatThinking /> : null}
    </AssistantMessage>
  );
}

/**
 * ChatPanel + ChatView + ChatComposer with the messages drawn the standard way. The app's own chat passes `history`
 * (`useChatHistory`): conversations, their list and the way back come with it. A chat without one (a page's panel)
 * passes `messages` and `busy`. The composer text is kept unless `value` / `onValueChange` are passed (to fill it from a
 * suggestion).
 */
export function AIChat<M extends ChatItem>({
  title,
  icon,
  placement,
  shown,
  onClose,
  scope,
  minimized,
  onMinimizedChange,
  loading = false,
  setup,
  history: chats,
  messages: ownMessages,
  busy: ownBusy,
  onSend,
  onStop,
  onRetry,
  onNewChat,
  placeholder,
  empty,
  listEnd,
  toolbar,
  emptyAction,
  triggers,
  actions,
  renderUser,
  renderAnswer,
  composer = true,
  value,
  onValueChange,
  widthKey,
}: {
  title: string;
  icon?: IconName;
  placement?: "workspace" | "screen";
  shown?: boolean;
  onClose: () => void;
  /** See ChatPanel. */
  scope?: string;
  minimized?: boolean;
  onMinimizedChange?: (minimized: boolean) => void;
  loading?: boolean;
  setup?: React.ReactNode;
  onSend: (text: string) => void;
  onStop?: () => void;
  /** Retry for a failed answer or a message that did not go (gets that message). */
  onRetry?: (m: M) => void;
  placeholder?: string;
  /** Shown while there is no message (ChatIntro, ChatSuggestions). */
  empty?: React.ReactNode;
  /** Under the last message (follow-up choices, a note). */
  listEnd?: React.ReactNode;
  /** Under the field (model picker, attachments). */
  toolbar?: React.ReactNode;
  /** The composer's action while its field is empty (see ChatComposer). */
  emptyAction?: ChatComposerAction;
  /** "/" snippets and "@" mentions of the composer (see ChatComposer). */
  triggers?: HintTrigger[];
  actions?: React.ReactNode;
  renderUser?: (m: M) => React.ReactNode;
  renderAnswer?: (m: M) => React.ReactNode;
  /** false hides the composer (read-only conversation). */
  composer?: boolean;
  value?: string;
  onValueChange?: (text: string) => void;
  widthKey?: string | null;
} & (
  | {
      /** The app's chat: `useChatHistory()`. The messages and `busy` come from it; there is no "new chat" button. */
      history: ChatHistory<M>;
      messages?: never;
      busy?: never;
      onNewChat?: never;
    }
  | {
      history?: undefined;
      /** A chat without a history: its messages. */
      messages: M[];
      /** A chat without a history: an answer is coming. */
      busy: boolean;
      /** Clears the conversation; the button shows once there is a message. */
      onNewChat?: () => void;
    }
)) {
  const messages = chats ? chats.messages : (ownMessages as M[]);
  const busy = chats ? chats.busy : Boolean(ownBusy);
  const [own, setOwn] = useState("");
  const text = value ?? (chats ? chats.draft : own);
  const setText = onValueChange ?? (chats ? chats.setDraft : setOwn);
  const last = [...messages].reverse().find((m) => m.role === "assistant");
  const chatShown = !loading && !setup;

  return (
    <ChatPanel data-semi="AIChat"
      title={title}
      icon={icon}
      placement={placement}
      shown={shown}
      onClose={onClose}
      scope={scope}
      minimized={minimized}
      onMinimizedChange={onMinimizedChange}
      actions={actions}
      history={chatShown ? chats : undefined}
      onNewChat={chatShown && composer && onNewChat && messages.length > 0 ? onNewChat : undefined}
      newChatDisabled={busy}
      widthKey={widthKey}
    >
      <ChatView
        loading={loading}
        setup={setup}
        busy={busy}
        label={title}
        empty={messages.length === 0}
        announcement={last?.error ?? last?.content}
        composer={
          composer && (
            <ChatComposer
              value={text}
              onChange={setText}
              onSend={(t) => {
                setText("");
                onSend(t);
              }}
              busy={busy}
              onStop={onStop}
              placeholder={placeholder}
              toolbar={toolbar}
              emptyAction={emptyAction}
              triggers={triggers}
            />
          )
        }
      >
        {messages.length === 0 && empty}
        {messages.map((m, i) => (
          <React.Fragment key={m.id ?? i}>
            {m.role === "user"
              ? (renderUser?.(m) ?? (
                  <UserMessage failed={m.failed} status={m.status} time={m.time} onRetry={onRetry ? () => onRetry(m) : undefined}>
                    {m.content}
                  </UserMessage>
                ))
              : (renderAnswer?.(m) ?? <ChatAnswer msg={m} onRetry={onRetry ? () => onRetry(m) : undefined} />)}
          </React.Fragment>
        ))}
        {listEnd}
      </ChatView>
    </ChatPanel>
  );
}

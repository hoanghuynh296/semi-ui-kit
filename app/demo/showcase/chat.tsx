"use client";

import { useState } from "react";
import { ChatIntro, ChatModelPicker, ChatSuggestion, ChatSuggestions, type IconName } from "@semi/ui";
import { Logo, type LogoName } from "@semi/ui/logos";

/** What both chats of the showcase share: the model pick under the field and the opening screen. */
const PROVIDERS: { id: string; name: string; logo: LogoName; models: { value: string; label: string; efforts?: boolean }[] }[] = [
  { id: "claude", name: "Claude", logo: "claude", models: [{ value: "opus", label: "Opus 5.5", efforts: true }, { value: "sonnet", label: "Sonnet 5.5", efforts: true }, { value: "haiku", label: "Haiku 5.5" }] },
  { id: "openai", name: "OpenAI", logo: "openai", models: [{ value: "gpt", label: "GPT-5", efforts: true }, { value: "gpt-mini", label: "GPT-5 mini" }] },
  { id: "local", name: "Ollama (máy này)", logo: "ollama", models: [{ value: "llama", label: "llama-local" }] },
];
const EFFORTS = [
  { value: "", label: "Tự động" },
  { value: "low", label: "Nhanh" },
  { value: "high", label: "Nghĩ kỹ" },
];

/** The composer toolbar of a chat: provider, model and effort, each chat keeping its own pick. */
export function useModelPicker() {
  const [provider, setProvider] = useState(PROVIDERS[0].id);
  const [model, setModel] = useState(PROVIDERS[0].models[0].value);
  const [effort, setEffort] = useState("");
  const current = PROVIDERS.find((p) => p.id === provider) ?? PROVIDERS[0];
  return (
    <ChatModelPicker
      providers={PROVIDERS.map((p) => ({ value: p.id, label: p.name, icon: <Logo name={p.logo} size="sm" className="!h-4 !w-4" /> }))}
      provider={provider}
      onProviderChange={(v) => {
        setProvider(v);
        setModel((PROVIDERS.find((p) => p.id === v) ?? PROVIDERS[0]).models[0].value);
      }}
      models={current.models.map(({ value, label }) => ({ value, label }))}
      model={model}
      onModelChange={setModel}
      efforts={current.models.find((m) => m.value === model)?.efforts ? EFFORTS : []}
      effort={effort}
      onEffortChange={setEffort}
    />
  );
}

/** The greeting and the questions to start from. */
export function ChatOpening({ title, children, suggestions, onPick }: { title: string; children: React.ReactNode; suggestions: { icon: IconName; text: string }[]; onPick: (text: string) => void }) {
  return (
    <>
      <ChatIntro title={title}>{children}</ChatIntro>
      <ChatSuggestions label="Gợi ý">
        {suggestions.map((s) => (
          <ChatSuggestion key={s.text} icon={s.icon} onClick={() => onPick(s.text)}>
            {s.text}
          </ChatSuggestion>
        ))}
      </ChatSuggestions>
    </>
  );
}

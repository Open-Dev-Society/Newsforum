"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Copy,
  Check,
  Plus,
  Mail,
  Radio,
  MessagesSquare,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { memberFetch } from "@/components/auth/MemberProvider";
import { maxKeys, resources, type KeySummary, type Resource } from "@/lib/agent-api";

function CopyButton({ value, label, target }: { value: string; label: string; target: string }) {
  const [status, setStatus] = useState<"ready" | "copied" | "manual">("ready");
  return (
    <button
      type="button"
      aria-live="polite"
      className="agent-copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setStatus("copied");
          setTimeout(() => setStatus("ready"), 1800);
        } catch {
          const text = document.getElementById(target);
          if (text) window.getSelection()?.selectAllChildren(text);
          setStatus("manual");
        }
      }}
    >
      {status === "copied" ? <Check size={14} /> : <Copy size={14} />}
      {status === "copied" ? "Copied" : status === "manual" ? "Copy manually" : label}
    </button>
  );
}

export function AgentKeys({ initialKeys }: { initialKeys: KeySummary[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [keys, setKeys] = useState(initialKeys);
  const [newKey, setNewKey] = useState<{ key: KeySummary; secret: string } | null>(null);
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function change(e: FormEvent, id?: string) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await memberFetch("/api/agent-keys", {
        method: id ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { name }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      if (id) {
        setKeys(keys.filter((k) => k.id !== id));
        if (newKey?.key.id === id) setNewKey(null);
      } else {
        const data = await res.json();
        setNewKey(data);
        setKeys([data.key, ...keys]);
        setName("");
      }
      setConfirm("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t update keys. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {newKey ? (
        <div className="rounded-lg bg-flame-soft p-4">
          <p role="status" className="mb-3 text-sm font-medium">
            Copy this key now. It won’t be shown again.
          </p>
          <code id="new-agent-key" className="select-all break-all text-[13px]">
            {newKey.secret}
          </code>
          <div className="mt-2 flex justify-between gap-2">
            <CopyButton target="new-agent-key" label="Copy key" value={newKey.secret} />
            <button className="section-link" onClick={() => setNewKey(null)}>
              Done
            </button>
          </div>
        </div>
      ) : keys.length >= maxKeys ? (
        <p className="text-sm text-muted">
          You have {maxKeys} active keys. Revoke one to create another.
        </p>
      ) : (
        <form onSubmit={change}>
          <label htmlFor="key-name" className="text-sm font-medium">
            Key name
          </label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <input
              id="key-name"
              disabled={!ready || busy}
              className="field min-w-0 flex-1 basis-36"
              placeholder="Morning digest"
              required
              maxLength={48}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button className="primary-button" disabled={busy || !name.trim()}>
              <Plus size={15} />
              Create key
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-delta-down">
          {error}
        </p>
      )}
      <ul>
        {keys.map((k) => (
          <li key={k.id} className="mt-4 border-t border-line pt-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold">
                {k.name}{" "}
                <span className="font-mono text-xs font-normal text-muted">…{k.suffix}</span>
              </p>
              <button
                className="min-h-9 text-sm font-medium text-delta-down hover:underline"
                disabled={busy}
                onClick={() => setConfirm(confirm === k.id ? "" : k.id)}
              >
                {confirm === k.id ? "Cancel" : "Revoke"}
              </button>
            </div>
            <p className="mt-1 text-xs text-muted">
              {k.lastUsed ? "Last used " + k.lastUsed.slice(0, 10) : "No requests yet"}
            </p>
            {confirm === k.id && (
              <div className="mt-3">
                <p className="mb-2">This will disconnect agents using this key.</p>
                <button className="primary-button" disabled={busy} onClick={(e) => change(e, k.id)}>
                  Revoke key
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

const endpoints = {
  feed: {
    title: "Live feed",
    icon: Radio,
    prompt:
      "Summarize the three latest tech stories in a morning briefing. Include a link to each original source.",
  },
  issues: {
    title: "The Friday Merge",
    icon: Mail,
    prompt:
      "Find the latest issue of The Friday Merge and link me to the developer tip. Tell me if it’s a sample.",
  },
  discussions: {
    title: "Forum discussions",
    icon: MessagesSquare,
    prompt:
      "Show me three recently active discussions, with a short summary, reply count, and link to each thread.",
  },
} satisfies Record<Resource, { title: string; icon: typeof Mail; prompt: string }>;

function examples(url: string) {
  return {
    cURL: `curl "${url}" \\
  -H "Authorization: Bearer $DEAR_LOCALHOST_KEY"`,
    JavaScript: `const key = process.env.DEAR_LOCALHOST_KEY;
const response = await fetch("${url}", {
  headers: { Authorization: "Bearer " + key }
});
console.log(await response.json());`,
    Python: `import os
from urllib.request import Request, urlopen

key = os.environ["DEAR_LOCALHOST_KEY"]
request = Request("${url}",
    headers={"Authorization": "Bearer " + key})
with urlopen(request) as response:
    print(response.read().decode())`,
  };
}
type Language = keyof ReturnType<typeof examples>;

export function RequestExample({ base }: { base: string }) {
  const [resource, setResource] = useState<Resource>("feed");
  const [language, setLanguage] = useState<Language>("cURL");
  const samples = examples(base + "/api/v1/" + resource + "?limit=3");
  const command = samples[language];
  const prompt = endpoints[resource].prompt;

  return (
    <div className="agent-explorer">
      <div role="group" aria-label="Choose an API endpoint" className="agent-sources">
        {(Object.keys(resources) as Resource[]).map((id) => {
          const { icon: Icon, title } = endpoints[id];
          return (
            <button
              type="button"
              key={id}
              aria-pressed={resource === id}
              onClick={() => setResource(id)}
              title={resources[id]}
            >
              <Icon size={21} strokeWidth={1.8} />
              <span>
                {title}
                <code>GET /api/v1/{id}</code>
              </span>
              <ChevronRight size={17} />
            </button>
          );
        })}
      </div>
      <div className="agent-examples">
        <div className="agent-terminal">
          <div className="agent-terminal-bar">
            <div role="group" aria-label="Code language">
              {(Object.keys(samples) as Language[]).map((lang) => (
                <button
                  type="button"
                  key={lang}
                  aria-pressed={lang === language}
                  onClick={() => setLanguage(lang)}
                >
                  {lang}
                </button>
              ))}
            </div>
            <CopyButton key={command} target="agent-code" value={command} label="Copy code" />
          </div>
          <pre id="agent-code" aria-label={language + " request for " + endpoints[resource].title}>
            <code>
              {command
                .split(/("[^"]*"|\b(?:curl|const|await|import|from|with|as|print)\b)/g)
                .map((part, i) =>
                  i % 2 ? (
                    <span
                      key={i}
                      className={part.startsWith('"') ? "agent-string" : "agent-keyword"}
                    >
                      {part}
                    </span>
                  ) : (
                    part
                  ),
                )}
            </code>
          </pre>
          <p>
            {language === "JavaScript" && "Use a Node.js ES module. "}Set{" "}
            <code>DEAR_LOCALHOST_KEY</code> in your environment. Keep it out of prompts.
          </p>
        </div>
        <div className="agent-prompt">
          <div>
            <h3>
              <Sparkles size={16} />
              Try this prompt
            </h3>
            <CopyButton key={prompt} target="agent-prompt" value={prompt} label="Copy prompt" />
          </div>
          <p aria-live="polite">
            “<span id="agent-prompt">{prompt}</span>”
          </p>
        </div>
      </div>
    </div>
  );
}

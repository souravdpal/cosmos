"use client";

import { useEffect, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { MAX_USERNAMES, parseUsernames, type Access } from "@/interface/test_interface";
import { s } from "./Ui";

interface Group { id: string; name: string; members?: Array<{ username?: string }> }
interface Suggestion { username: string; name: string; relationship: "friend" | "requested" | "stranger"; groups: Array<{ id: string; name: string }> }
interface AccessPanelProps { accent: string; value: Access; onChange: (next: Access) => void }

export default function AccessPanel({ accent, value, onChange }: AccessPanelProps) {
  const [draft, setDraft] = useState(""); const [invalid, setInvalid] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]); const [groups, setGroups] = useState<Group[]>([]);
  const groupIds = value.groupIds ?? [];
  useEffect(() => { fetch("/api/groups", { credentials: "include" }).then((r) => r.json()).then((data) => setGroups(data.groups ?? [])).catch(() => setGroups([])); }, []);
  useEffect(() => {
    const query = draft.trim().replace(/^@/, "");
    if (query.length < 1) { setSuggestions([]); return; }
    const controller = new AbortController(); const timer = window.setTimeout(() => {
      fetch(`/api/social/username-suggestions?q=${encodeURIComponent(query)}`, { credentials: "include", signal: controller.signal })
        .then((r) => r.json()).then((data) => setSuggestions(data.suggestions ?? [])).catch(() => undefined);
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [draft]);
  const commit = (text: string) => {
    if (!text.trim()) return;
    const { valid, invalid: bad } = parseUsernames(text); setInvalid(bad); setDraft(""); setSuggestions([]);
    if (valid.length) onChange({ ...value, restricted: true, usernames: Array.from(new Set([...value.usernames, ...valid])).slice(0, MAX_USERNAMES) });
  };
  const addSuggestion = (username: string) => onChange({ ...value, restricted: true, usernames: Array.from(new Set([...value.usernames, username])).slice(0, MAX_USERNAMES) });
  const toggleGroup = (id: string) => { const next = groupIds.includes(id) ? groupIds.filter((item) => item !== id) : [...groupIds, id]; onChange({ ...value, restricted: next.length > 0 || value.usernames.length > 0, groupIds: next }); };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter" || e.key === "," || e.key === " ") { e.preventDefault(); commit(draft); } else if (e.key === "Backspace" && !draft && value.usernames.length) onChange({ ...value, usernames: value.usernames.slice(0, -1) }); };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => { e.preventDefault(); commit(e.clipboardData.getData("text")); };

  return <div style={s.card}>
    <strong>Who can take this test?</strong>
    <div style={{ marginTop: 8, display: "grid", gap: 6, fontSize: 14 }}>
      <label style={s.row}><input type="radio" name="qm-access" checked={!value.restricted && groupIds.length === 0} onChange={() => onChange({ ...value, restricted: false, usernames: [], groupIds: [] })}/> Anyone with the link</label>
      <label style={s.row}><input type="radio" name="qm-access" checked={value.restricted || groupIds.length > 0} onChange={() => onChange({ ...value, restricted: true })}/> Only invited students or groups</label>
    </div>
    {(value.restricted || groupIds.length > 0) && <div style={{ marginTop: 12 }}>
      <label style={s.label}>Invite specific students</label>
      <div style={{ ...s.input, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", position: "relative" }}>
        {value.usernames.map((username) => <span key={username} style={{ background: "var(--qm-subtle)", border: "1px solid var(--qm-input-border)", borderRadius: 999, padding: "2px 8px", fontSize: 13 }}>{username} <button type="button" aria-label={`Remove ${username}`} onClick={() => onChange({ ...value, usernames: value.usernames.filter((item) => item !== username) })} style={{ border: 0, background: "transparent", cursor: "pointer", color: "inherit" }}>×</button></span>)}
        <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown} onPaste={onPaste} onBlur={() => window.setTimeout(() => { commit(draft); }, 140)} placeholder={value.usernames.length ? "Add a username…" : "Type a username to find a learner"} style={{ flex: 1, minWidth: 200, border: 0, outline: 0, background: "transparent", color: "var(--qm-text)", fontSize: 14 }}/>
        {suggestions.length > 0 && <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900">{suggestions.map((item) => <button key={item.username} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => { addSuggestion(item.username); setDraft(""); setSuggestions([]); }} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-indigo-50 dark:hover:bg-slate-800"><span className="min-w-0"><span className="block truncate text-sm font-semibold">{item.name} <span className="font-normal text-indigo-600">@{item.username}</span></span><span className="block truncate text-xs text-slate-500">{item.groups.length ? `In ${item.groups.map((group) => group.name).join(", ")}` : item.relationship === "friend" ? "Your friend" : "No shared group"}</span></span><span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold uppercase text-slate-600 dark:bg-slate-700 dark:text-slate-300">{item.relationship}</span></button>)}</div>}
      </div>
      <small style={{ color: "var(--qm-muted)" }}>{value.usernames.length} student(s) invited. Suggestions identify friends and shared groups. Press Enter or paste a username list to add manually.</small>
      {invalid.length > 0 && <div style={s.error}>Not added (3–32 letters, numbers, . _ - only): {invalid.join(", ")}</div>}
    </div>}
    <div style={{ marginTop: 14 }}><label style={s.label}>Share with study groups</label>{groups.length ? <div style={{ display: "grid", gap: 7, marginTop: 8 }}>{groups.map((group) => <label key={group.id} style={{ ...s.row, justifyContent: "space-between", border: "1px solid var(--qm-input-border)", borderRadius: 10, padding: "9px 11px" }}><span><input type="checkbox" checked={groupIds.includes(group.id)} onChange={() => toggleGroup(group.id)}/> {group.name}</span><small style={{ color: "var(--qm-muted)" }}>{group.members?.length ?? 0} members</small></label>)}</div> : <p style={{ color: "var(--qm-muted)", fontSize: 13, marginTop: 6 }}>Create or join a study group first to share tests with a class.</p>}</div>
    {(value.usernames.length > 0 || groupIds.length > 0) && <div style={{ marginTop: 10 }}><button type="button" style={s.btn(accent, "outline")} onClick={() => onChange({ restricted: false, usernames: [], groupIds: [] })}>Clear invited audience</button></div>}
  </div>;
}

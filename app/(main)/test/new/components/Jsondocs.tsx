"use client";
import { useState, type CSSProperties } from "react";
import { QUESTION_TYPES, TYPE_LABELS, type QuestionType } from "@/interface/test_interface";
import { s } from "./Ui";

type DocTab = "quick" | "types" | "fields" | "extras";
const DOC_TABS: { id: DocTab; label: string }[] = [
  { id: "quick", label: "Quick start" },
  { id: "types", label: "Question types" },
  { id: "fields", label: "Field reference" },
  { id: "extras", label: "Students, expiry & images" },
];

// ---------- Examples ----------
const TYPE_EXAMPLES: Record<QuestionType, string> = {
  mcq_single: `{
  "type": "mcq_single",
  "text": "Which organelle produces most of the cell's ATP?",
  "points": 2,
  "options": [
    { "text": "Nucleus" },
    { "text": "Mitochondria", "isCorrect": true },
    { "text": "Ribosome" },
    { "text": "Golgi body" }
  ],
  "explanation": "Mitochondria carry out cellular respiration."
}`,
  mcq_multiple: `{
  "type": "mcq_multiple",
  "text": "Select all prime numbers.",
  "points": 3,
  "options": [
    { "text": "2", "isCorrect": true },
    { "text": "4" },
    { "text": "5", "isCorrect": true },
    { "text": "9" }
  ]
}`,
  true_false: `{
  "type": "true_false",
  "text": "DNA is double stranded.",
  "correctAnswer": true
}`,
  short_answer: `{
  "type": "short_answer",
  "text": "What process do plants use to make food from sunlight?",
  "acceptedAnswers": ["photosynthesis", "Photosynthesis"]
}`,
  long_answer: `{
  "type": "long_answer",
  "text": "Explain how vaccines train the immune system.",
  "points": 10,
  "rubric": "Mentions antigens, memory cells and faster secondary response."
}`,
};

const FULL_EXAMPLE = `{
  "title": "Biology Quiz – Chapter 3",
  "description": "Cells and organelles",
  "examLevel": "Grade 10",
  "durationMinutes": 30,
  "expiresAt": null,
  "imageSubmission": { "enabled": false },
  "access": { "restricted": false, "usernames": [] },
  "questions": [
    { "type": "mcq_single", "text": "Which organelle produces most ATP?", "points": 2, "explanation": "Cellular respiration occurs here.", "requiresImage": false, "options": [{ "text": "Nucleus", "isCorrect": false }, { "text": "Mitochondria", "isCorrect": true }] },
    { "type": "mcq_multiple", "text": "Select all prime numbers.", "points": 2, "explanation": "A prime has exactly two factors.", "requiresImage": false, "options": [{ "text": "2", "isCorrect": true }, { "text": "4", "isCorrect": false }, { "text": "5", "isCorrect": true }] },
    { "type": "true_false", "text": "DNA is double stranded.", "points": 1, "explanation": "Most cellular DNA forms a double helix.", "requiresImage": false, "correctAnswer": true },
    { "type": "short_answer", "text": "What process do plants use to make food?", "points": 1, "explanation": "This process uses light energy.", "requiresImage": false, "acceptedAnswers": ["photosynthesis"] },
    { "type": "long_answer", "text": "Explain how vaccines train the immune system.", "points": 10, "explanation": "Mention immune memory.", "requiresImage": false, "rubric": "Mentions antigens, memory cells, and a faster secondary response." }
  ]
}`;

const ACCESS_EXAMPLE = `"access": {
  "restricted": true,
  "usernames": ["aisha_k", "ravi.s", "tom-w"],
  "groupIds": ["a1b2c3d4e5f6789012345678"]
}`;

const EXPIRY_EXAMPLE = `"expiresAt": "2026-12-31T23:59:00Z"   // UTC
"expiresAt": "2026-12-31T23:59:00+05:30"   // with a time zone offset
"expiresAt": null   // never expires`;

const IMAGE_EXAMPLE = `{
  "title": "Art Class Test",
  "description": "Submit a photo of the completed drawing.",
  "examLevel": "Grade 8",
  "durationMinutes": 30,
  "expiresAt": null,
  "imageSubmission": { "enabled": true },
  "access": { "restricted": false, "usernames": [] },
  "questions": [
    {
      "type": "long_answer",
      "text": "Draw a still life and upload a clear photo of your work.",
      "points": 10,
      "explanation": "Submit one image showing the complete drawing.",
      "requiresImage": true,
      "rubric": "Composition, proportion, shading, and use of the requested objects."
    },
    {
      "type": "short_answer",
      "text": "Name one shading technique used.",
      "points": 1,
      "explanation": "Answers may vary.",
      "requiresImage": false,
      "acceptedAnswers": ["hatching", "cross-hatching", "blending"]
    }
  ]
}`;

const AI_PROMPT_HELP = `# Instruction: Convert my source material into a Cosmos test JSON object

Return exactly one valid JSON object. Do not add Markdown fences, comments, prose, trailing commas, or fields outside this schema. Use double-quoted JSON keys and strings. Do not invent answer keys; derive them from the supplied source, and flag ambiguity by choosing a suitable question that is answerable from that source.

## Test object fields
- title (required string, max 200 characters)
- description (string, optional, max 2000 characters)
- examLevel (string up to 80 characters or null, optional; e.g. Grade 10 or GCSE)
- durationMinutes (integer 1–1440, or null for no time limit)
- expiresAt (future ISO 8601 date-time string, or null for no expiry)
- imageSubmission (required object: {"enabled": boolean}); set true if any question requires an uploaded answer image, otherwise false
- access (object: {"restricted": boolean, "usernames": string[], "groupIds": string[]}); use {"restricted":false,"usernames":[],"groupIds":[]} unless I specify students/groups. Usernames must be 3–32 letters, numbers, dot, underscore, or dash. Never invent a group ID.
- questions (required array of 1–200 question objects)

## Fields on every question
- type (required; one of ${QUESTION_TYPES.join(", ")})
- text (required string, max 2000 characters)
- points (integer 1–100; default 1)
- explanation (optional string, max 2000 characters)
- requiresImage (required boolean in your output; true only when that question must include an uploaded image)

Image rules: imageSubmission.enabled is a test-wide permission. Set it to true if and only if at least one question has requiresImage:true. Set requiresImage:true only on questions that need a photo/scan; set it false on every other question. A question marked true requires the test-wide setting to be true, or validation will reject the JSON. For image-based questions, write the prompt so students know what to photograph or upload. Never use this field to add an image to the question prompt itself.

## Type-specific fields
- mcq_single: options array of 2–10 {"text": string (max 500 characters), "isCorrect": boolean}; exactly one isCorrect must be true
- mcq_multiple: options array of 2–10 {"text": string (max 500 characters), "isCorrect": boolean}; one or more isCorrect values must be true
- true_false: correctAnswer must be the JSON boolean true or false
- short_answer: acceptedAnswers array of 1–10 accepted strings, each max 500 characters
- long_answer: rubric is an optional string describing marking criteria (max 2000 characters)

Do not put options on non-MCQ questions. Keep each question self-contained and ensure every required field is present. Escape backslashes in LaTeX strings so the final JSON parses. Use plain JSON booleans and null, never quoted versions.

## Complete valid example
${FULL_EXAMPLE}

## My source material and requested test settings
`;

/** Builds N blank-but-valid questions of one type to fill in. */
export function buildTemplate(n: number, type: QuestionType): string {
  const count = Math.max(1, Math.min(50, Math.floor(n) || 1));
  const questions = Array.from({ length: count }, (_, i) => {
    const base = { type, text: `Question ${i + 1} text`, points: 1 };
    switch (type) {
      case "mcq_single":
      case "mcq_multiple":
        return { ...base, options: [{ text: "Option A", isCorrect: true }, { text: "Option B" }, { text: "Option C" }, { text: "Option D" }] };
      case "true_false":
        return { ...base, correctAnswer: true };
      case "short_answer":
        return { ...base, acceptedAnswers: ["answer"] };
      default:
        return { ...base, rubric: "" };
    }
  });
  return JSON.stringify(
    {
      title: "My test",
      description: "",
      durationMinutes: 30,
      expiresAt: null,
      imageSubmission: { enabled: false },
      access: { restricted: false, usernames: [] },
      questions,
    },
    null,
    2
  );
}

// ---------- Small UI helpers ----------
const preStyle: CSSProperties = {
  margin: 0, padding: 12, background: "var(--qm-subtle)", border: "1px solid var(--qm-border)", borderRadius: 8,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 12.5, overflow: "auto", maxHeight: 340, color: "var(--qm-text)",
};
const cell: CSSProperties = { padding: "6px 8px", borderBottom: "1px solid var(--qm-border)", verticalAlign: "top", textAlign: "left" };

function CopyButton({ text, accent, label = "Copy" }: { text: string; accent: string; label?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch { /* Try the compatibility fallback below. */ }
    if (!copied) {
      const field = document.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      field.style.pointerEvents = "none";
      document.body.appendChild(field);
      field.select();
      field.setSelectionRange(0, field.value.length);
      try { copied = document.execCommand("copy"); } catch { copied = false; }
      field.remove();
    }
    setStatus(copied ? "copied" : "failed");
    window.setTimeout(() => setStatus("idle"), 2500);
  };
  return (
    <button type="button" style={s.btn(accent, "outline")} onClick={() => void copy()} aria-live="polite">
      {status === "copied" ? "Copied ✓" : status === "failed" ? "Copy failed" : label}
    </button>
  );
}

function CodeBlock({ code, accent, onUse, useLabel = "Use as my JSON" }: { code: string; accent: string; onUse?: (code: string) => void; useLabel?: string }) {
  return (
    <div style={{ margin: "8px 0 14px" }}>
      <div style={{ ...s.row, justifyContent: "flex-end", marginBottom: 6 }}>
        <CopyButton text={code} accent={accent} />
        {onUse && (
          <button type="button" style={s.btn(accent)} onClick={() => onUse(code)}>
            {useLabel}
          </button>
        )}
      </div>
      <pre style={preStyle}>{code}</pre>
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, marginBottom: 12 }}>
        <thead>
          <tr>{head.map((h) => <th key={h} style={{ ...cell, color: "var(--qm-muted)" }}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} style={{ ...cell, fontFamily: j === 0 ? "ui-monospace, Menlo, monospace" : undefined }}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface JsonDocsProps {
  accent: string;
  onInsert: (json: string) => void;
}

/** "Little docs" for the JSON format, shown under the paste box. */
export default function JsonDocs({ accent, onInsert }: JsonDocsProps) {
  const [tab, setTab] = useState<DocTab>("quick");
  const [typeTab, setTypeTab] = useState<QuestionType>("mcq_single");
  const [count, setCount] = useState("10");
  const [tplType, setTplType] = useState<QuestionType>("mcq_single");

  return (
    <div style={s.card}>
      <strong>📘 JSON format guide</strong>
      <div style={{ ...s.row, flexWrap: "wrap", margin: "10px 0" }}>
        {DOC_TABS.map((t) => (
          <button key={t.id} type="button" style={s.btn(accent, tab === t.id ? "solid" : "outline")} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "quick" && (
        <div style={{ fontSize: 14 }}>
          <p style={{ marginTop: 0 }}>
            A test is one JSON object. All questions live in the <code>questions</code> array. To add more questions, add more
            objects to that array, separated by commas.
          </p>
          <CodeBlock code={FULL_EXAMPLE} accent={accent} onUse={onInsert} />

          <strong>Need many questions? Generate a blank template</strong>
          <div style={{ ...s.row, flexWrap: "wrap", margin: "8px 0" }}>
            <input style={{ ...s.input, width: 80 }} type="number" min={1} max={50} value={count} onChange={(e) => setCount(e.target.value)} />
            <select style={{ ...s.input, width: "auto" }} value={tplType} onChange={(e) => setTplType(e.target.value as QuestionType)}>
              {QUESTION_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
            </select>
            <button type="button" style={s.btn(accent)} onClick={() => onInsert(buildTemplate(Number(count), tplType))}>
              Fill box with {Math.max(1, Math.min(50, Number(count) || 1))} blank question(s)
            </button>
          </div>
          <small style={{ color: "var(--qm-muted)" }}>Then edit the text and answers. Max 50 per template, 200 per test.</small>

          <div style={{ marginTop: 14 }}>
            <strong>Have your questions in a doc already?</strong>
            <p style={{ margin: "6px 0" }}>Copy this instruction, paste it into any AI chatbot followed by your questions, then paste its reply above.</p>
            <CopyButton text={AI_PROMPT_HELP} accent={accent} label="Copy chatbot instruction" />
          </div>
        </div>
      )}

      {tab === "types" && (
        <div style={{ fontSize: 14 }}>
          <div style={{ ...s.row, flexWrap: "wrap", marginBottom: 6 }}>
            {QUESTION_TYPES.map((t) => (
              <button key={t} type="button" style={s.btn(accent, typeTab === t ? "solid" : "outline")} onClick={() => setTypeTab(t)}>
                {t}
              </button>
            ))}
          </div>
          <p style={{ margin: "6px 0" }}>
            <strong>{TYPE_LABELS[typeTab]}</strong>
            {typeTab === "mcq_single" && " — 2 to 10 options, exactly one with isCorrect: true."}
            {typeTab === "mcq_multiple" && " — 2 to 10 options, at least one with isCorrect: true."}
            {typeTab === "true_false" && " — correctAnswer must be true or false."}
            {typeTab === "short_answer" && " — list every accepted spelling in acceptedAnswers (1 to 10)."}
            {typeTab === "long_answer" && " — graded by the teacher; rubric is optional."}
          </p>
          <CodeBlock code={TYPE_EXAMPLES[typeTab]} accent={accent} />
          <small style={{ color: "var(--qm-muted)" }}>Paste this object inside the questions array.</small>
        </div>
      )}

      {tab === "fields" && (
        <div style={{ fontSize: 14 }}>
          <strong>Test fields</strong>
          <Table
            head={["Field", "Type", "Required", "Notes"]}
            rows={[
              ["title", "string", "yes", "Up to 200 characters."],
              ["description", "string", "no", "Up to 2000 characters."],
              ["durationMinutes", "number", "no", "1 to 1440. Leave out for no time limit."],
              ["expiresAt", "string (ISO date-time) | null", "no", "Must be in the future. Leave out or null for no expiry."],
              ["imageSubmission", "{ enabled: boolean }", "no", "Must be true if any question has requiresImage: true."],
              ["access", "{ restricted, usernames, groupIds? }", "no", "Default: anyone with the link. Select study groups in the builder to share with a class."],
              ["questions", "array", "yes", "1 to 200 questions."],
            ]}
          />
          <strong>Question fields (all types)</strong>
          <Table
            head={["Field", "Type", "Required", "Notes"]}
            rows={[
              ["type", "string", "yes", QUESTION_TYPES.join(" | ")],
              ["text", "string", "yes", "Up to 2000 characters. “question” also works."],
              ["points", "number", "no", "1 to 100. Default 1."],
              ["explanation", "string", "no", "Shown after answering. Up to 2000 characters."],
              ["requiresImage", "boolean", "no", "Set true only for questions requiring an uploaded image; otherwise false. Requires imageSubmission.enabled: true."],
              ["id", "string", "no", "Created automatically if missing."],
            ]}
          />
          <strong>Type-specific fields</strong>
          <Table
            head={["Field", "Used by", "Required", "Notes"]}
            rows={[
              ["options", "mcq_single, mcq_multiple", "yes", "2 to 10 items: { text, isCorrect }. Text up to 500 chars."],
              ["correctAnswer", "true_false", "yes", "true or false."],
              ["acceptedAnswers", "short_answer", "yes", "1 to 10 strings, up to 500 chars each."],
              ["rubric", "long_answer", "no", "Grading notes."],
            ]}
          />
          <strong>Good to know</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18, lineHeight: 1.6 }}>
            <li>You can also paste just an array of questions, but then there is no title, so add one in the test fields.</li>
            <li>Unknown fields are ignored, and HTML tags are removed from all text.</li>
            <li>Maximum size is about 1 MB. Click Validate to see every problem at once, with the question number.</li>
          </ul>
        </div>
      )}

      {tab === "extras" && (
        <div style={{ fontSize: 14 }}>
          <strong>Restrict the test to certain students</strong>
          <p style={{ margin: "6px 0" }}>
            Usernames are 3–32 characters: letters, numbers, dot, underscore or dash. They are lowercased automatically, and a leading @ is removed.
          </p>
          <CodeBlock code={ACCESS_EXAMPLE} accent={accent} />
          <p style={{ margin: "6px 0" }}>
            If you also choose “Only specific students” in the access panel above the tabs, that list is used and the <code>access</code> in your
            JSON is ignored. If the panel is on “Anyone with the link”, the JSON’s <code>access</code> applies.
          </p>

          <strong>Set an expiry date</strong>
          <CodeBlock code={EXPIRY_EXAMPLE} accent={accent} />
          <p style={{ margin: "6px 0" }}>
            <code>expiresAt</code> is the last moment students can take the test. Use an ISO 8601 date-time in the future. If you also pick a
            date in the “Test expiry” panel above the tabs, the panel’s date is used and the JSON’s <code>expiresAt</code> is ignored.
          </p>

          <strong>Make students upload an image</strong>
          <CodeBlock code={IMAGE_EXAMPLE} accent={accent} />
          <p style={{ margin: "6px 0" }}>
            Set <code>imageSubmission.enabled</code> to <code>true</code> to allow image uploads, then set <code>requiresImage: true</code> only on questions that need one. Set it to <code>false</code> on other questions. The page checkbox enables image uploads; each question checkbox controls whether that question requires an image.
          </p>
        </div>
      )}
    </div>
  );
}

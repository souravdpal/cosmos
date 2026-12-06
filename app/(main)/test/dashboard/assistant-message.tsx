import type { ReactNode } from "react";
import MathContent from "../[id]/components/math-content";

function InlineMarkdown({ text }: { text: string }) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return (
    <>
      {tokens.map((token, index) => {
        if (token.startsWith("**") && token.endsWith("**")) {
          return <strong key={index} className="font-semibold">{token.slice(2, -2)}</strong>;
        }
        if (token.startsWith("`") && token.endsWith("`")) {
          return <code key={index} className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[0.92em] dark:bg-slate-700">{token.slice(1, -1)}</code>;
        }
        if (token.startsWith("*") && token.endsWith("*")) {
          return <em key={index}>{token.slice(1, -1)}</em>;
        }
        return <MathContent key={index} text={token} className="!inline" />;
      })}
    </>
  );
}

function cells(line: string) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}

function isTableRow(line: string) {
  return line.trim().startsWith("|") && line.includes("|");
}

function isTableSeparator(line: string) {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());
}

function Paragraph({ children }: { children: ReactNode }) {
  return <p className="whitespace-pre-wrap leading-7">{children}</p>;
}

/** Renders the small Markdown subset used by the dashboard assistant, without HTML injection. */
export default function AssistantMessage({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];

  for (let index = 0; index < lines.length;) {
    const line = lines[index].trim();
    if (!line) { index += 1; continue; }

    if (isTableRow(line)) {
      const tableLines: string[] = [];
      while (index < lines.length && isTableRow(lines[index])) tableLines.push(lines[index++]);
      const hasHeader = tableLines.length > 1 && isTableSeparator(tableLines[1]);
      const dataRows = hasHeader ? tableLines.slice(2) : tableLines;
      const headerCells = hasHeader ? cells(tableLines[0]) : [];
      blocks.push(
        <div key={`table-${index}`} className="my-2 max-w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="w-full min-w-[32rem] border-collapse text-left text-xs sm:text-sm">
            {hasHeader && <thead className="bg-slate-200/70 dark:bg-slate-700/70"><tr>{headerCells.map((cell, i) => <th key={i} className="px-3 py-2 font-semibold">{<InlineMarkdown text={cell} />}</th>)}</tr></thead>}
            <tbody>{dataRows.map((row, rowIndex) => <tr key={rowIndex} className="border-t border-slate-200 dark:border-slate-700">{cells(row).map((cell, cellIndex) => <td key={cellIndex} className="max-w-64 px-3 py-2 align-top"><InlineMarkdown text={cell} /></td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const size = heading[1].length === 1 ? "text-base" : "text-sm";
      blocks.push(<h3 key={`heading-${index}`} className={`${size} font-semibold text-slate-900 dark:text-white`}><InlineMarkdown text={heading[2]} /></h3>);
      index += 1;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) items.push(lines[index++].replace(/^\s*[-*]\s+/, ""));
      blocks.push(<ul key={`list-${index}`} className="list-disc space-y-1 pl-5 marker:text-indigo-500">{items.map((item, i) => <li key={i}><InlineMarkdown text={item} /></li>)}</ul>);
      continue;
    }

    if (/^\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+[.)]\s+/.test(lines[index])) items.push(lines[index++].replace(/^\s*\d+[.)]\s+/, ""));
      blocks.push(<ol key={`ordered-${index}`} className="list-decimal space-y-1 pl-5 marker:text-indigo-500">{items.map((item, i) => <li key={i}><InlineMarkdown text={item} /></li>)}</ol>);
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isTableRow(lines[index]) && !/^(#{1,3})\s|^[-*]\s+|^\d+[.)]\s+/.test(lines[index].trim())) paragraph.push(lines[index++].trim());
    blocks.push(<Paragraph key={`paragraph-${index}`}><InlineMarkdown text={paragraph.join(" ")} /></Paragraph>);
  }

  return <div className="space-y-2 break-words">{blocks}</div>;
}

"use client";

import katex from "katex";
import "katex/dist/katex.min.css";

const MATH_DELIMITERS = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+\$)/g;

function getFormula(part: string) {
  if (part.startsWith("$$")) return { formula: part.slice(2, -2), displayMode: true };
  if (part.startsWith("\\[")) return { formula: part.slice(2, -2), displayMode: true };
  if (part.startsWith("\\(")) return { formula: part.slice(2, -2), displayMode: false };
  return { formula: part.slice(1, -1), displayMode: false };
}

export default function MathContent({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <span className={`block min-w-0 whitespace-pre-wrap ${className}`}>
      {text.split(MATH_DELIMITERS).map((part, index) => {
        if (index % 2 === 0) {
          return part ? <span key={index}>{part}</span> : null;
        }

        const { formula, displayMode } = getFormula(part);
        const markup = katex.renderToString(formula, {
          displayMode,
          output: "htmlAndMathml",
          throwOnError: false,
          trust: false,
        });

        return (
          <span
            key={index}
            className={
              displayMode
                ? "my-3 block max-w-full overflow-x-auto py-1 text-center"
                : "mx-0.5 inline-block max-w-full overflow-x-auto align-middle"
            }
            dangerouslySetInnerHTML={{ __html: markup }}
          />
        );
      })}
    </span>
  );
}

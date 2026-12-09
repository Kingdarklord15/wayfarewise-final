import { BookOpen } from "lucide-react";
import { Children, cloneElement, isValidElement, useState } from "react";
import ReactMarkdown from "react-markdown";

/** Renders markdown and turns [n] markers into buttons that reveal the matching source. */
export default function Answer({ text, sources = [], streaming = false }) {
  const [open, setOpen] = useState(null);
  const byN = Object.fromEntries(sources.map((s) => [s.n, s]));

  const cite = (children) =>
    Children.map(children, (child) => {
      if (typeof child === "string") {
        return child.split(/(\[\d+\])/g).map((part, i) => {
          const m = part.match(/^\[(\d+)\]$/);
          if (!m || !byN[m[1]]) return part;
          const n = Number(m[1]);
          return (
            <button
              key={i}
              type="button"
              onClick={() => setOpen(open === n ? null : n)}
              className={`mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1 align-text-top text-xs font-bold ${open === n ? "bg-peacock text-white" : "bg-peacock-soft text-peacock-deep hover:bg-peacock hover:text-white"}`}
              aria-label={`Source ${n}: ${byN[n].title}`}
            >
              {n}
            </button>
          );
        });
      }
      if (isValidElement(child) && child.props?.children) {
        return cloneElement(child, {}, cite(child.props.children));
      }
      return child;
    });

  const components = {
    p: ({ children }) => <p>{cite(children)}</p>,
    li: ({ children }) => <li>{cite(children)}</li>
  };

  const source = open ? byN[open] : null;
  return (
    <div>
      <div className="prose-chat">
        <ReactMarkdown components={components}>{text || ""}</ReactMarkdown>
        {streaming && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-peacock align-middle" />}
      </div>
      {source && (
        <div className="mt-2 rounded-xl border border-peacock/30 bg-peacock-soft/60 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-bold text-peacock-deep">
            <BookOpen className="h-4 w-4" /> {source.title}, {source.section}
          </p>
          <p className="mt-1 text-ink">{source.snippet}</p>
        </div>
      )}
      {!streaming && sources.length > 0 && !source && (
        <p className="mt-2 text-sm text-ink-faint">
          Based on {sources.length} guide {sources.length === 1 ? "section" : "sections"}. Tap a number to see the source.
        </p>
      )}
    </div>
  );
}

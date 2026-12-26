import { Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { groupResults } from "./searchItems";
import type { SearchAnswer, SearchGroup, SearchItem } from "./types";
import { useGlobalSearch } from "./useGlobalSearch";
import "./search.css";

/** Which row is highlighted, for the answer that was on screen when it was chosen. A new answer clears it. */
type Highlight = { index: number; answer: SearchAnswer | undefined };

function SearchPanel({
  groups,
  failed,
  query,
  listboxId,
  optionId,
  activeIndex,
  onPick,
}: {
  groups: SearchGroup[];
  failed: boolean;
  query: string;
  listboxId: string;
  optionId: (item: SearchItem) => string;
  activeIndex: number;
  onPick: (item: SearchItem) => void;
}) {
  if (failed) return <p className="search-message">Search isn&apos;t working. Try again.</p>;
  if (groups.length === 0) return <p className="search-message">No results for &quot;{query}&quot;</p>;

  return (
    <div role="listbox" id={listboxId} aria-label="Search results">
      {groups.map((group) => (
        <div key={group.key} role="group" aria-labelledby={`${listboxId}-${group.key}`}>
          <div className="search-heading" id={`${listboxId}-${group.key}`}>
            {group.heading}
          </div>
          {group.items.map((item) => (
            <div
              key={item.key}
              id={optionId(item)}
              role="option"
              aria-selected={item.index === activeIndex}
              tabIndex={-1}
              className="search-option"
              // Keeps the focus in the box when a row is pressed.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onPick(item)}
              onKeyDown={(event) => event.key === "Enter" && onPick(item)}
            >
              <span className="search-name">{item.name}</span>
              {item.detail && <span className="search-detail">{item.detail}</span>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** The top bar's search box. Finds organizations, contacts and deals, and opens the one you pick. */
export function GlobalSearch() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState<Highlight>({ index: -1, answer: undefined });
  const container = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const baseId = useId();
  const listboxId = `${baseId}-results`;
  const optionId = (item: SearchItem) => `${baseId}-${item.key}`;

  const { answer, failed } = useGlobalSearch(text);
  const groups = useMemo(() => (answer ? groupResults(answer.results) : []), [answer]);
  const items = groups.flatMap((group) => group.items);
  const activeIndex = highlight.answer === answer && highlight.index < items.length ? highlight.index : -1;
  const showingPanel = open && text.trim() !== "" && (failed || answer !== undefined);
  const showingRows = showingPanel && !failed && items.length > 0;
  const activeItem = showingRows && activeIndex >= 0 ? items[activeIndex] : undefined;

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  function pick(item: SearchItem) {
    navigate(`/${item.path}/${item.id}`);
    setText("");
    setOpen(false);
  }

  function move(step: 1 | -1) {
    if (items.length === 0) return;
    const next =
      activeIndex === -1 ? (step === 1 ? 0 : items.length - 1) : (activeIndex + step + items.length) % items.length;
    setHighlight({ index: next, answer });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!showingPanel) setOpen(true);
      else move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter" && activeItem) {
      event.preventDefault();
      pick(activeItem);
    }
  }

  return (
    <div className="global-search" ref={container}>
      <Search size={16} aria-hidden="true" />
      <input
        className="global-search-input"
        type="text"
        role="combobox"
        aria-label="Search"
        aria-autocomplete="list"
        aria-expanded={showingPanel}
        aria-controls={showingRows ? listboxId : undefined}
        aria-activedescendant={activeItem ? optionId(activeItem) : undefined}
        autoComplete="off"
        placeholder="Search organizations, contacts and deals"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {showingPanel && (
        <div className="search-panel">
          <SearchPanel
            groups={groups}
            failed={failed}
            query={answer?.query ?? ""}
            listboxId={listboxId}
            optionId={optionId}
            activeIndex={activeIndex}
            onPick={pick}
          />
        </div>
      )}
    </div>
  );
}

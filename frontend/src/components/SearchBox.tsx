import { Search } from "lucide-react";
import { useEffect, useState } from "react";

/** A search box that reports what was typed 200ms after typing stops. */
export function SearchBox({ placeholder, onSearch }: { placeholder: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => onSearch(text.trim()), 200);
    return () => clearTimeout(timer);
  }, [text, onSearch]);

  return (
    <label className="search">
      <Search size={16} aria-hidden="true" />
      <span className="visually-hidden">Search</span>
      <input
        className="input"
        type="search"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </label>
  );
}

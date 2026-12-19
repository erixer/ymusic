import { Search } from "lucide-react";

export default function SearchBar({ query, onChange, onSubmit }) {
  return (
    <form className="search-box" onSubmit={onSubmit} role="search">
      <Search size={18} />
      <input
        value={query}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search songs, artists, moods..."
        aria-label="Search music"
      />
      <kbd>↵</kbd>
    </form>
  );
}

import { GlobalSearch } from "./search/GlobalSearch";
import "./topBar.css";
import { UserMenu } from "./UserMenu";

export function TopBar() {
  return (
    <header className="top-bar">
      <GlobalSearch />
      <UserMenu />
    </header>
  );
}

import { AccountPage } from "./AccountPage";
import { RatingsPage, WatchlistPage } from "./ListPages";
import { Placeholder } from "./Placeholder";
import { RatePage } from "./RatePage";
import { SearchPage } from "./SearchPage";
import { SuggestionsPage } from "./SuggestionsPage";
import { TitlePage } from "./TitlePage";
import { useRoute, type Route } from "./route";
import { Shell } from "./Shell";

export function App() {
  const route = useRoute();
  return (
    <Shell current={route.page}>
      <PageFor route={route} />
    </Shell>
  );
}

function PageFor({ route }: { route: Route }) {
  switch (route.page) {
    case "suggestions":
      return <SuggestionsPage key={route.kind ?? "all"} kind={route.kind} />;
    case "rate":
      return <RatePage />;
    case "watchlist":
      return <WatchlistPage />;
    case "ratings":
      return <RatingsPage />;
    case "search":
      return <SearchPage query={route.query} />;
    case "title":
      return <TitlePage key={route.id} id={route.id} />;
    case "account":
      return <AccountPage />;
    case "login":
      return null;
    case "not-found":
      return <Placeholder title="Not found">There is no page at this address.</Placeholder>;
  }
}

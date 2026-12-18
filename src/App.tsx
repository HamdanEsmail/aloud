import { Link } from "./components/Link";
import { Shell } from "./components/Shell";
import { usePath } from "./lib/router";
import { Home } from "./pages/Home";
import { SessionPage } from "./pages/SessionPage";

/** Decides which page to show from the address bar. */
export default function App() {
  const path = usePath();
  if (path === "/") return <Home />;

  const session = /^\/s\/([^/]+)\/?$/.exec(path);
  // The key makes React start the page afresh when the session changes.
  if (session) return <SessionPage key={session[1]} id={session[1]} />;

  return (
    <Shell>
      <div className="py-16">
        <h1 className="font-serif text-4xl">There is nothing at this address</h1>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full bg-ink px-5 py-2.5 font-medium text-paper"
        >
          Go to the start
        </Link>
      </div>
    </Shell>
  );
}

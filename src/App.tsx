import { Link } from "./components/Link";
import { Shell } from "./components/Shell";
import { looks } from "./lib/looks";
import { usePath } from "./lib/router";
import { ExamPage } from "./pages/ExamPage";
import { Home } from "./pages/Home";
import { SessionPage } from "./pages/SessionPage";

/**
 * Decides which page to show from the address bar.
 *
 *   /         the start
 *   /e/…      an exam, before anyone sits it
 *   /s/…      one sitting of an exam: live while it runs, a receipt afterwards
 */
export default function App() {
  const path = usePath();
  if (path === "/") return <Home />;

  // The key makes React start the page afresh when the address changes.
  const exam = /^\/e\/([^/]+)\/?$/.exec(path);
  if (exam) return <ExamPage key={exam[1]} examKey={exam[1]} />;

  const session = /^\/s\/([^/]+)\/?$/.exec(path);
  if (session) return <SessionPage key={session[1]} id={session[1]} />;

  return (
    <Shell>
      <div className="py-16">
        <h1 className={looks.h1}>Nothing here</h1>
        <p className="mt-4 text-soft">That link doesn&rsquo;t go anywhere. It might be mistyped.</p>
        <Link href="/" className={`mt-6 ${looks.primary}`}>
          Back to the start
        </Link>
      </div>
    </Shell>
  );
}

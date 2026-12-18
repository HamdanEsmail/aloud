import { Component, type ErrorInfo, type ReactNode } from "react";

/**
 * A safety net for the whole page. If any part of the page hits an error while
 * drawing itself, React would otherwise remove everything and leave a blank
 * screen. This catches the error and shows a way forward instead.
 *
 * Nothing is lost when this appears: the session lives in the backend, so
 * reloading brings it straight back.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Aloud: the page hit an error", error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-xl px-6 py-24">
        <h1 className="font-serif text-4xl">Something went wrong on this page</h1>
        <p className="mt-3 leading-relaxed text-soft">
          Your session is saved. Reloading the page brings it back.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 rounded-full bg-ink px-5 py-2.5 font-medium text-paper transition hover:bg-ink/85"
        >
          Reload the page
        </button>
      </div>
    );
  }
}

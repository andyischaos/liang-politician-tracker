import { Component, StrictMode, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import TrackerApp from "./TrackerApp";
import { ModerationPage } from "./components/ModerationPage";
import "./theme.css";

class AppBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Tracker failed to render", error, info.componentStack);
  }
  render() {
    return this.state.failed ? (
      <main className="fatal-error">
        <h1>The record could not be loaded.</h1>
        <p>
          This is a site error, not an empty dataset. Please reload or report
          the problem on GitHub.
        </p>
        <a href="https://github.com/andyischaos/liang-politician-tracker/issues/new">
          Report a site error
        </a>
      </main>
    ) : (
      this.props.children
    );
  }
}
const root = document.getElementById("root");
if (!root) throw new Error("Missing application root");
createRoot(root).render(
  <StrictMode>
    <AppBoundary>
      {window.location.pathname.replace(/\/$/, "").endsWith("/moderate") ? (
        <ModerationPage />
      ) : (
        <TrackerApp />
      )}
    </AppBoundary>
  </StrictMode>,
);

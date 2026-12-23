import ReactBadge from "../badges/react-badge";
import TailwindBadge from "../badges/tailwind-badge";
import TanStackBadge from "../badges/tanstack-badge";
import TypeScriptBadge from "../badges/typescript-badge";

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="border-t bg-card/40">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 py-4 text-xs text-muted-foreground sm:flex-row">
        <p>
          &copy;
          {CURRENT_YEAR}
          {" "}
          SoloLedger. Built for independent 1099 contractors.
        </p>
        <div className="flex items-center gap-2">
          <ReactBadge />
          <TypeScriptBadge />
          <TanStackBadge />
          <TailwindBadge />
        </div>
      </div>
    </footer>
  );
}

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
        <p className="tabular-nums">Cash-Basis Ledger &bull; IRS 1040-ES Ready</p>
      </div>
    </footer>
  );
}

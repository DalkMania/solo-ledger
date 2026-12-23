import { Fragment } from "react/jsx-runtime";

export function Logo() {
  return (
    <Fragment>
      <div className="flex h-4 w-4 items-center justify-center  text-foreground transition-colors">
        <svg
          xmlns="http://w3.org"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <rect width="16" height="20" x="4" y="2" rx="2" />
          <line x1="8" x2="16" y1="7" y2="7" />
          <line x1="8" x2="16" y1="11" y2="11" />
          <line x1="8" x2="12" y1="15" y2="15" />
          <path d="M15 15.5l1.5 1.5L19 14" />
        </svg>
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-base font-medium tracking-tight text-foreground">
          <span className="font-extrabold">S</span>
          olo
          <span className="font-extrabold">L</span>
          edger
        </span>
      </div>
    </Fragment>
  );
}

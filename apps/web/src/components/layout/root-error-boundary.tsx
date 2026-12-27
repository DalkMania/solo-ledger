import type { ErrorComponentProps } from "@tanstack/react-router";

import { Link, useRouter } from "@tanstack/react-router";

import { Button, buttonVariants } from "@/components/ui/button";

export function RootErrorFallback({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-bold tracking-tight">Unable to load workspace</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {error instanceof Error
          ? error.message
          : "An unexpected error occurred while connecting to the API."}
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          onClick={() => {
            reset();
            void router.invalidate();
          }}
        >
          Retry
        </Button>
        <Link to="/" className={buttonVariants({ variant: "outline" })}>
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}

export function RootNotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-bold tracking-tight">Page Not Found</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        The page you requested does not exist in SoloLedger.
      </p>
      <Link to="/" className={buttonVariants({ variant: "default" })}>
        Back to Dashboard
      </Link>
    </div>
  );
}

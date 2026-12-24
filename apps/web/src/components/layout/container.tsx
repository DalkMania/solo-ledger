import type { ReactNode } from "react";

import { cn } from "cn";

type ContainerProps = {
  children: ReactNode;
  className?: string;
} & React.ComponentProps<"div">;

export function Container({ children, className, ...props }: ContainerProps) {
  return (
    <div className={cn([`w-full max-w-7xl mx-auto py-8 px-5 relative`, className])} {...props}>
      {children}
    </div>
  );
}

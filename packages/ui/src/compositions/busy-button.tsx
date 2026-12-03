import { Loader2 } from "lucide-react";
import type { ComponentProps } from "react";

import { Button } from "../components/button";
import { cn } from "../lib/utils";

type BusyButtonProps = ComponentProps<typeof Button> & { isPending: boolean; pendingLabel: string };

const LABEL = "col-start-1 row-start-1 flex items-center gap-1.5";

const BusyButton = ({ children, isPending, pendingLabel, ...props }: BusyButtonProps) => (
  <Button aria-busy={isPending} disabled={isPending} {...props}>
    <span className="grid justify-items-center">
      <span aria-hidden={isPending} className={cn(LABEL, isPending && "invisible")}>
        {children}
      </span>
      <span aria-hidden={!isPending} className={cn(LABEL, !isPending && "invisible")}>
        <Loader2 className={cn("size-4", isPending && "motion-safe:animate-spin")} />
        {pendingLabel}
      </span>
    </span>
  </Button>
);

export { BusyButton };

export type { BusyButtonProps };

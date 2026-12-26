import { cn } from "@/lib/utils"

/** A placeholder with a slow sheen (the .skeleton class in app.css); still under reduced motion. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("skeleton", className)}
      {...props}
    />
  )
}

export { Skeleton }

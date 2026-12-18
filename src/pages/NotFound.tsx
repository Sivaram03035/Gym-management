import { Link } from "react-router-dom";
import { Compass, Home } from "lucide-react";
import { Button } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-2xl border border-line bg-panel text-volt">
        <Compass className="h-7 w-7" />
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-volt">404</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-cream">Page not found</h1>
        <p className="mt-1 max-w-sm text-sm text-mist">
          That page does not exist, or you may not have permission to view it. Use the navigation to get back on track.
        </p>
      </div>
      <Link to="/">
        <Button icon={<Home className="h-4 w-4" />}>Back to dashboard</Button>
      </Link>
    </div>
  );
}

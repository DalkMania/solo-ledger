import TanStackIcon from "../icons/tanstack-icon";
import { Badge } from "../ui/badge";

function TanStackBadge() {
  return (
    <a href="https://tanstack.com" target="_blank">
      <Badge variant="outline">
        <TanStackIcon />
        TanStack Libraries
      </Badge>
    </a>
  );
}

export default TanStackBadge;

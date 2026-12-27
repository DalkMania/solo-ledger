import HonoIcon from "../icons/hono-icon";
import { Badge } from "../ui/badge";

function HonoBadge() {
  return (
    <a href="https://hono.dev" target="_blank">
      <Badge variant="outline">
        <HonoIcon />
        Hono
      </Badge>
    </a>
  );
}

export default HonoBadge;

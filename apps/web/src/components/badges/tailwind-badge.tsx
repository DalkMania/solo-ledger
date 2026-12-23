import TailwindIcon from "../icons/tailwind-icon";
import { Badge } from "../ui/badge";

function TailwindBadge() {
  return (
    <a href="https://tailwindcss.com" target="_blank">
      <Badge variant="outline">
        <TailwindIcon />
        Tailwind CSS
      </Badge>
    </a>
  );
}

export default TailwindBadge;

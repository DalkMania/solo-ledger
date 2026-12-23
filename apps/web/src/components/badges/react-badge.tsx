import ReactIcon from "../icons/react-icon";
import { Badge } from "../ui/badge";

function ReactBadge() {
  return (
    <a href="https://tailwindcss.com" target="_blank">
      <Badge variant="outline">
        <ReactIcon />
        React
      </Badge>
    </a>
  );
}

export default ReactBadge;

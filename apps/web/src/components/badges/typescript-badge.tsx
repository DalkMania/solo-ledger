import TypeScriptIcon from "../icons/typescript-icon";
import { Badge } from "../ui/badge";

function TypeScriptBadge() {
  return (
    <a href="https://www.typescriptlang.org" target="_blank">
      <Badge variant="outline">
        <TypeScriptIcon />
        TypeScript
      </Badge>
    </a>
  );
}

export default TypeScriptBadge;

import { MidiButton } from "@atoms/buttons/Button";
import type { LinkedRenderNode } from "@shared/types";

export function CardLinkedRender({
  node,
  action,
}: {
  node: LinkedRenderNode;
  action: () => void;
}) {
  return (
    <div>
      <h3>{node.name}</h3>
      <MidiButton onClick={action} text="Загрузить" />
    </div>
  );
}

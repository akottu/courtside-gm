import Icon from "@/components/ui/Icon";

/** A daily puzzle's tile mark: you've done today's. */
export default function PuzzleDoneMark() {
  return (
    <span title="Done today" className="text-lime-400">
      <Icon name="check" title="Done today" />
    </span>
  );
}

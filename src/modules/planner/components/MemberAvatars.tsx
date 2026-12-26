import type { ShareMember } from "@/features/members/types";
import { Avatar } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";

const VISIBLE_MEMBERS = 3;

/** The first people of a list, and how many more there are. The parent names them for screen readers. */
export function MemberAvatars({ members, size = "md" }: { members: ShareMember[]; size?: "sm" | "md" }) {
  const hidden = members.length - VISIBLE_MEMBERS;
  return (
    <span className={cn("flex items-center", size === "sm" ? "-space-x-1.5" : "-space-x-2")}>
      {members.slice(0, VISIBLE_MEMBERS).map((member) => (
        <span key={member.userId} className="flex rounded-full ring-2 ring-background">
          <Avatar displayName={member.displayName} photoUrl={member.photoUrl} size={size} />
        </span>
      ))}
      {hidden > 0 && (
        <span
          className={cn("pe-1 text-muted-foreground tabular-nums", size === "sm" ? "ps-2 text-xs" : "ps-3")}>
          +{hidden}
        </span>
      )}
    </span>
  );
}

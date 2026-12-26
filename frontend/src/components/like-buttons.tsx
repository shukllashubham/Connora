import { setLike } from "@/app/actions";
import { ActionForm } from "./action-form";
import { Badge } from "./ui";

/** Likes and passes teach Connora which prospects to bring next. */
export function LikeButtons({ id, liked }: { id: string; liked: boolean | null }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {liked === true ? <Badge tone="good">Liked</Badge> : <ActionForm action={setLike.bind(null, id, true)} submit="Like" quiet />}
      {liked === false ? <Badge>Not a fit</Badge> : <ActionForm action={setLike.bind(null, id, false)} submit="Not a fit" quiet />}
    </div>
  );
}

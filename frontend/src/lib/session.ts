import "server-only";
import type { Me } from "@connora/backend/types";
import { redirect } from "next/navigation";
import { cache } from "react";
import { get, getOrNull } from "./api";

export const getMe = cache(() => getOrNull<Me>("/me"));

/** Every page behind sign-in starts here. Sends new people to finish their profile first. */
export const requireMe = cache(async () => {
  const me = await get<Me>("/me");
  if (!me.profile) redirect("/welcome");
  return { ...me, profile: me.profile };
});

import type { Prisma } from "../generated/prisma/index";

export type ThreadFilter = Prisma.ThreadWhereInput;

export const kPageSize = 20;

export const kDefaultFilter: ThreadFilter = {
  archived: false,
};
export type kPresetFilterType =
  | "inbox"
  | "my_turn"
  | "involved"
  | "bookmarked"
  | "direct_review"
  | "review_requested"
  | "assigned"
  | "mention"
  | "archivable";
export const kPresetFilterSearches: Record<kPresetFilterType, string> = {
  inbox: "",
  my_turn: "unread:true reasons:author,comment,manual,mention",
  involved: "reasons:author,comment,manual,mention,team_mention",
  bookmarked: "bookmarked:true",
  direct_review: "review-requested:me state:open",
  review_requested: "reasons:review_requested bot:false",
  assigned: "reasons:assign bot:false",
  mention: "reasons:mention",
  archivable: "state:closed bookmarked:false reasons:subscribed",
};

export function repoFilter(repoId: string): ThreadFilter {
  return {
    repository_id: repoId,
    archived: false,
  };
}

import type { IssueMapEdge } from "./issueMap.types";

/** Preserve legacy labels when the server has not provided typed evidence. */
export const typedRelation = (edge: IssueMapEdge): string => {
  if (edge.membership_eligible === false) return "REFERENCE_ENTITY";
  if (edge.shared_people?.length) return "SHARED_ACTOR";
  if (edge.shared_organizations?.length) return "SHARED_ORGANIZATION";
  if (edge.shared_places?.length) return "SHARED_PLACE";
  if (edge.shared_untyped?.length && edge.relation_type === "SHARED_ACTOR") return "SHARED_ENTITY";
  return edge.relation_type;
};

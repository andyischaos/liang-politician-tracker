import { dataset } from "../src/lib/dataset";

export function reviewsThrough(cutoff: string, reviews = dataset.reviews) {
  const completedAt = new Map<string, number>();
  for (const batch of dataset.meta.researchBatches ?? []) {
    if (!batch.cutoff) continue;
    for (const id of batch.reviewIds ?? [])
      completedAt.set(
        id,
        Math.min(completedAt.get(id) ?? Infinity, Date.parse(batch.cutoff)),
      );
  }
  const instant = Date.parse(cutoff);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
  return reviews.filter((review) => {
    const checkedAt = review.checkedAt
      ? Date.parse(review.checkedAt)
      : completedAt.get(review.id);
    return checkedAt === undefined
      ? review.checkedOn <= day
      : checkedAt <= instant;
  });
}

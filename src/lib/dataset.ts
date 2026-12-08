import rawPeople from "../../data/people.json";
import rawSources from "../../data/sources.json";
import rawEvents from "../../data/events.json";
import rawReviews from "../../data/reviews.json";
import rawMeta from "../../data/meta.json";
import {
  eventSchema,
  metaSchema,
  personSchema,
  searchReviewSchema,
  sourceSchema,
  type Dataset,
} from "./schema";

export const dataset: Dataset = {
  people: personSchema.array().parse(rawPeople),
  sources: sourceSchema.array().parse(rawSources),
  events: eventSchema.array().parse(rawEvents),
  reviews: searchReviewSchema.array().parse(rawReviews),
  meta: metaSchema.parse(rawMeta),
};

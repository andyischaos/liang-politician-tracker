import rawPeople from "../../data/people.json";
import morePeople from "../../data/people-extra.json";
import newYorkPeople from "../../data/people-ny.json";
import rawSources from "../../data/sources.json";
import moreSources from "../../data/sources-extra.json";
import newYorkSources from "../../data/sources-ny.json";
import xSources from "../../data/sources-x.json";
import rawEvents from "../../data/events.json";
import newYorkEvents from "../../data/events-ny.json";
import xEvents from "../../data/events-x.json";
import rawReviews from "../../data/reviews.json";
import newYorkReviews from "../../data/reviews-ny.json";
import xReviews from "../../data/reviews-x.json";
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
  people: personSchema
    .array()
    .parse([...rawPeople, ...morePeople, ...newYorkPeople]),
  sources: sourceSchema
    .array()
    .parse([...rawSources, ...moreSources, ...newYorkSources, ...xSources]),
  events: eventSchema
    .array()
    .parse([...rawEvents, ...newYorkEvents, ...xEvents]),
  reviews: searchReviewSchema
    .array()
    .parse([...rawReviews, ...newYorkReviews, ...xReviews]),
  meta: metaSchema.parse(rawMeta),
};

import rawCommunity from "../../data/community.json";
import { communitySchema } from "../../shared/submissions";

export const communityData = communitySchema.parse(rawCommunity);

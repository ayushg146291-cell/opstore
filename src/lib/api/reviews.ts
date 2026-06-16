import { listReviewsForProductFn } from "./reviews.functions";
import type { Review } from "../types";

export const reviewsApi = {
  async listForProduct(productId: string): Promise<Review[]> {
    return await listReviewsForProductFn({ data: { productId } });
  },
};

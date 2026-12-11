export type ReviewRatingFilter = "" | 1 | 2 | 3 | 4 | 5;

export const reviewRatingFilters: readonly Exclude<ReviewRatingFilter, "">[] = [5, 4, 3, 2, 1];

export type RdQueryValue = string | number | boolean;

export type RdQueryParams = Record<
  string,
  RdQueryValue | RdQueryValue[] | undefined
>;

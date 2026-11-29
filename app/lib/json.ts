// app/lib/json.ts
// JSON cannot hold BigInt, so we send money values as strings
export const toJson = (value: unknown) =>
  JSON.parse(
    JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? v.toString() : v))
  );

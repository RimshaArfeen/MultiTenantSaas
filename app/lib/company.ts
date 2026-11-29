// app/lib/company.ts
export const toNameKey = (name: string) =>
  name.trim().toLowerCase().replace(/\s+/g, " ");

const expected = "employee_management_test";
export function checkUrl(value: string | undefined) {
  if (!value) throw new Error("Missing test DATABASE_URL");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid test DATABASE_URL");
  }
  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    url.pathname !== "/" + expected ||
    url.searchParams.has("database") ||
    url.searchParams.has("dbname")
  )
    throw new Error("Refusing to run outside " + expected);
  return value;
}
export function checkDatabase(rows: { name: string }[]) {
  if (rows.length !== 1 || rows[0]?.name !== expected)
    throw new Error("Connected database is not " + expected);
}

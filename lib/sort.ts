export type SortDir = "asc" | "desc"

export function parseSort<T extends string>(
  searchParams: URLSearchParams,
  allowedFields: readonly T[],
  defaultField: T,
  defaultDir: SortDir = "desc"
): { sortBy: T; sortDir: SortDir } {
  const requestedField = searchParams.get("sortBy") as T | null
  const requestedDir = searchParams.get("sortDir")

  const sortBy =
    requestedField && allowedFields.includes(requestedField)
      ? requestedField
      : defaultField
  const sortDir: SortDir =
    requestedDir === "asc" || requestedDir === "desc"
      ? requestedDir
      : defaultDir

  return { sortBy, sortDir }
}

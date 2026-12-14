export type FormFieldValue = string | Blob;

/**
 * Builds a native browser FormData (never the Node-only `form-data` package).
 * Callers must not set a `Content-Type` header when sending it: the browser adds
 * `multipart/form-data; boundary=...` itself, and a hand-written header has no boundary.
 */
export function buildFormData(fields: Record<string, FormFieldValue | undefined>): FormData {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== undefined) formData.append(name, value);
  }
  return formData;
}
/**
 * Largest payment QR image accepted. Kept well under the 1 MB Server Action body limit;
 * a QR image is usually 20–200 KB. Shared by the upload form and the server action.
 */
export const QR_MAX_BYTES = 700 * 1024;

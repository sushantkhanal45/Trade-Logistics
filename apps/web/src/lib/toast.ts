import { toast } from "sonner";

/** Long enough to notice, read and reach the Undo button. */
export const UNDO_MS = 8000;

/**
 * Wraps a server action so a successful save shows a toast. The toast is raised here rather
 * than in an effect, because the page that reloads after a save may drop the form first.
 * Errors, and the redirect some actions end with, pass through untouched.
 */
export function withSavedToast<S extends { status: string }>(
  action: (prev: S, formData: FormData) => Promise<S>,
  message: string | ((state: Extract<S, { status: "saved" }>) => string),
) {
  return async (prev: S, formData: FormData): Promise<S> => {
    const state = await action(prev, formData);
    if (state.status === "saved") {
      const text = typeof message === "string" ? message : message(state as Extract<S, { status: "saved" }>);
      // Order messages can be a full sentence: give them longer.
      toast.success(text, { duration: text.length > 40 ? 7000 : 4000 });
    }
    return state;
  };
}

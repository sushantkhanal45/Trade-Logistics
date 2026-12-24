import { notFound } from "next/navigation";

/**
 * Any address under /en or /ne that matches no page: shows the site's own not-found page
 * (in the right language, with the header and footer) instead of the bare default one.
 */
export default function UnknownPage(): never {
  notFound();
}

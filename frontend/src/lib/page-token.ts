/**
 * Stands for the page number in a pagination address template: the server builds one address with it, and the
 * page box (components/ui/page-jump) swaps in the number typed. Kept out of the client component's file, since a
 * server component reading a value exported from a "use client" file gets a reference, not the value.
 */
export const PAGE_TOKEN = "987654321";

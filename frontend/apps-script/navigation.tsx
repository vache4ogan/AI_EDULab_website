import type { ComponentProps } from "react";

export function usePathname() {
  const page = document.body.dataset.page;
  return page ? `/${page}` : "/";
}

export function useRouter() {
  // The student catalog already refreshes its lists through Apps Script.
  return { refresh() {} };
}

export default function Link({ href = "/", ...props }: ComponentProps<"a">) {
  const deployment = document.body.dataset.deployment;
  const target = new URL(deployment || window.location.href);
  target.search = "";
  if (href !== "/") target.searchParams.set("page", href.slice(1));
  return <a {...props} href={target.href} target="_top" />;
}

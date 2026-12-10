import type { AnchorHTMLAttributes, ImgHTMLAttributes } from "react";

export function usePathname() {
  const page = document.body.dataset.page;
  return page ? "/" + page : "/";
}

export function Link({ href = "/", ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const base = document.body.dataset.deployment || "";
  const page = href.replace(/^\//, "");
  return <a {...props} href={base + (page ? "?page=" + encodeURIComponent(page) : "")} />;
}

type ImageProps = ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean; unoptimized?: boolean };

export function Image({ fill, unoptimized, style, ...props }: ImageProps) {
  void unoptimized;
  return <img {...props} alt={props.alt || ""} style={fill ? {
    position: "absolute", height: "100%", width: "100%", inset: 0, ...style,
  } : style} />;
}

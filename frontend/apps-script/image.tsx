import type { ComponentProps } from "react";

declare const PORTAL_IMAGES: Record<string, string>;

type PortalImageProps = Pick<ComponentProps<"img">, "alt" | "loading" | "className"> & {
  src: string;
  fill?: boolean;
  unoptimized?: boolean;
};

export default function PortalImage({ src, alt, fill, loading, className }: PortalImageProps) {
  const classes = fill ? `absolute inset-0 size-full ${className ?? ""}` : className;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={PORTAL_IMAGES[src]} alt={alt} loading={loading} className={classes} />;
}

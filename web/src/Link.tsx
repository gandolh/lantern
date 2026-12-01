import type { AnchorHTMLAttributes } from "react";
import { followLink, hrefOf, type Route } from "./route";

export function Link({ to, ...rest }: { to: Route } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return <a {...rest} href={hrefOf(to)} onClick={followLink} />;
}

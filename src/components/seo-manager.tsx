import { useLocation } from "react-router-dom";
import { metaForPath, usePageMeta } from "@/lib/seo";

export function SeoManager() {
  const location = useLocation();
  usePageMeta(metaForPath(location.pathname));
  return null;
}

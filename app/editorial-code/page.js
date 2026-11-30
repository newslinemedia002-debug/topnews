import InfoPage from "@/components/InfoPage";
import { getSitePage, pageMetadata } from "@/lib/site-pages";

const page = getSitePage("editorial-code");

export const metadata = pageMetadata("editorial-code");

export default function EditorialCodePage() {
  return <InfoPage page={page} />;
}

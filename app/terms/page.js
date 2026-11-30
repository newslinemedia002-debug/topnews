import InfoPage from "@/components/InfoPage";
import { getSitePage, pageMetadata } from "@/lib/site-pages";

const page = getSitePage("terms");

export const metadata = pageMetadata("terms");

export default function TermsPage() {
  return <InfoPage page={page} />;
}

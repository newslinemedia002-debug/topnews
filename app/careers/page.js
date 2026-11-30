import InfoPage from "@/components/InfoPage";
import MessageForm from "@/components/MessageForm";
import { getSitePage, pageMetadata } from "@/lib/site-pages";

const page = getSitePage("careers");

export const metadata = pageMetadata("careers");

export default function CareersPage() {
  return (
    <InfoPage page={page}>
      <MessageForm kind="careers" />
    </InfoPage>
  );
}

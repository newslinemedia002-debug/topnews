import InfoPage from "@/components/InfoPage";
import MessageForm from "@/components/MessageForm";
import { getSitePage, pageMetadata } from "@/lib/site-pages";

const page = getSitePage("privacy");

export const metadata = pageMetadata("privacy");

export default function PrivacyPage() {
  return (
    <InfoPage page={page}>
      <MessageForm kind="privacy" />
    </InfoPage>
  );
}

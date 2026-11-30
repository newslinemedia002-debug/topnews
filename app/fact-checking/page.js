import InfoPage from "@/components/InfoPage";
import MessageForm from "@/components/MessageForm";
import { getSitePage, pageMetadata } from "@/lib/site-pages";

const page = getSitePage("fact-checking");

export const metadata = pageMetadata("fact-checking");

export default function FactCheckingPage() {
  return (
    <InfoPage page={page}>
      <MessageForm kind="correction" />
    </InfoPage>
  );
}

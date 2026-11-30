import InfoPage from "@/components/InfoPage";
import MessageForm from "@/components/MessageForm";
import { getSitePage, pageMetadata } from "@/lib/site-pages";

const page = getSitePage("about");

export const metadata = pageMetadata("about");

export default function AboutPage() {
  return (
    <InfoPage page={page}>
      <MessageForm kind="tip" />
    </InfoPage>
  );
}

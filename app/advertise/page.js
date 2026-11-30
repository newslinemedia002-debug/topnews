import AdvertiseForm from "@/components/AdvertiseForm";
import InfoPage from "@/components/InfoPage";
import { getSitePage, pageMetadata } from "@/lib/site-pages";

const page = getSitePage("advertise");

export const metadata = pageMetadata("advertise");

export default function AdvertisePage() {
  return (
    <InfoPage page={page}>
      <AdvertiseForm />
    </InfoPage>
  );
}

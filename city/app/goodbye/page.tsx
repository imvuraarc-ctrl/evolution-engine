import { Frame } from "@city/components/frame";
import { Lead, PageTitle } from "@city/components/parts";

export default function GoodbyePage() {
  return (
    <Frame viewer={null} narrow>
      <PageTitle>Your account is gone</PageTitle>
      <Lead>Your Room, posts, notes and email address have been deleted. If somebody reported something, that report is kept for up to 90 days after it is decided, without your name.</Lead>
    </Frame>
  );
}

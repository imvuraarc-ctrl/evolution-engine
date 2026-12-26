import { Frame } from "@city/components/frame";
import { Lead, PageTitle } from "@city/components/parts";

export default function RefusedPage() {
  return (
    <Frame viewer={null} narrow>
      <PageTitle>We can’t open an account</PageTitle>
      <Lead>We can’t open an account with these details. We haven’t kept them, and this invitation has ended. If you made a typing mistake, ask the person who invited you for a new one.</Lead>
    </Frame>
  );
}

"use client";
import {
  XShareButton,
  HatenaShareButton,
  LineShareButton,
  FacebookShareButton,
  XLegacyIcon,
  HatenaLegacyIcon,
  LineLegacyIcon,
  FacebookLegacyIcon,
} from "react-share";

const URL = "https://walnuts.dev";
const title = "Walnuts․dev\n";

export default function Share({
  className,
  size = 32,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <div className={className}>
      <XShareButton url={URL} text={title + "@walnuts1018\n"}>
        <XLegacyIcon size={size} round={true} />
      </XShareButton>
      <FacebookShareButton url={URL} title={title}>
        <FacebookLegacyIcon size={size} round={true} />
      </FacebookShareButton>
      <HatenaShareButton url={URL} shareTitle={title}>
        <HatenaLegacyIcon size={size} round={true} />
      </HatenaShareButton>
      <LineShareButton url={URL} text={title}>
        <LineLegacyIcon size={size} round={true} />
      </LineShareButton>
    </div>
  );
}

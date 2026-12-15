import Image from "next/image";
import { Files } from "lucide-react";

type IconProps = { size?: number; className?: string };

export function TotalLeadsIcon({ size = 20, className }: IconProps) {
  return <Files size={size} className={className} aria-hidden="true" />;
}

export function ActiveLeadsIcon({ size = 20, className }: IconProps) {
  return <Image src="/images/lead-summary-active.png" alt="" width={size} height={size} className={className} unoptimized />;
}

export function ConvertedLeadsIcon({ size = 20, className }: IconProps) {
  return <Image src="/images/lead-summary-converted.png" alt="" width={size} height={size} className={className} unoptimized />;
}

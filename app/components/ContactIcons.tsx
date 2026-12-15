import Image from "next/image";

export function PhoneIcon({ size = 14 }: { size?: number }) {
  return <Image src="/images/contact-phone.png" alt="" width={size} height={size} unoptimized className="shrink-0 object-contain" />;
}

export function LocationIcon({ size = 14 }: { size?: number }) {
  return <Image src="/images/contact-location.png" alt="" width={size} height={size} unoptimized className="shrink-0 object-contain" />;
}

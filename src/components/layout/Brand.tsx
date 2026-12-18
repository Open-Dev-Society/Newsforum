import Image from "next/image";
import Link from "next/link";
import { SITE_CONFIG } from "@/lib/constants";

export function Brand() {
  return (
    <Link href="/" aria-label={SITE_CONFIG.name + " home"} className="brand">
      <Image src="/icon.svg" width={38} height={33} alt="" unoptimized />
      {SITE_CONFIG.name}
    </Link>
  );
}

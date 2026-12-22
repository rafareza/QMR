import Image from "next/image";

interface Bp3ipLogoProps {
  size?: number;
  className?: string;
}

/** Menampilkan logo resmi BP3IP Jakarta dalam bentuk lingkaran yang rapi. */
export function Bp3ipLogo({ size = 44, className = "" }: Bp3ipLogoProps) {
  return (
    <Image
      src="/bp3ip-logo.jpg"
      alt="Logo BP3IP Jakarta"
      width={size}
      height={size}
      loading="eager"
      className={`rounded-full object-contain shrink-0 ${className}`.trim()}
    />
  );
}

import Link from "next/link";
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="ZIZ INC. — главная">
      <img src="/assets/logo-mark.png" width="34" height="36" alt="" />
      <span>ZIZ INC.</span>
    </Link>
  );
}

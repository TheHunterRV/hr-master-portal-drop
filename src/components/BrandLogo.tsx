const logo = new URL('../tdo-logo.jpeg', import.meta.url).href;

export function BrandLogo() {
  return (
    <span className="inline-flex items-center gap-3 text-white">
      <img src={logo} alt="" width={40} height={40} className="size-10 shrink-0 rounded-sm bg-white object-contain" />
      <span className="text-sm font-bold tracking-[.16em]">TDO</span>
    </span>
  );
}


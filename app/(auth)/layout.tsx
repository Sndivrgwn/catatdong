import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] px-4 py-12 text-[#121212]">
      <div className="mb-6 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-2xl font-extrabold tracking-tight text-[#121212]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FFDE59] text-base font-black shadow-[3px_3px_0px_0px_#121212]">
            C
          </span>
          CatatDong
        </Link>
        <p className="mt-2 text-sm font-medium text-[#525252]">
          Kelola keuangan pribadi & keluarga dengan tegas dan akurat
        </p>
      </div>
      <div className="neo-card-lg w-full max-w-md p-6 sm:p-8">{children}</div>
    </div>
  );
}

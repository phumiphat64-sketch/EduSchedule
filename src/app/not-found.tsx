import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-bold">ลิงก์นี้เปิดไม่ได้แล้ว</h1>
      <p className="text-ink-soft">
        ถ้าเป็นลิงก์ตารางเรียนที่เพื่อนแชร์มา เจ้าของอาจปิดลิงก์แชร์หรือลบแผนนั้นไปแล้ว ลองขอลิงก์ใหม่จากเพื่อน
      </p>
      <Link href="/" className="press inline-flex min-h-11 w-fit items-center rounded-[4px] bg-navy px-4 font-semibold text-white">
        ไปจัดตารางเรียนของฉัน
      </Link>
    </main>
  );
}

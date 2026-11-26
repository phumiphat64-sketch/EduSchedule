"use client";

/** Anything the page could not recover from: a database outage, cookies switched off, a crash. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-bold">เปิดตารางเรียนไม่ได้ในตอนนี้</h1>
      <p className="text-ink-soft">
        ระบบอาจขัดข้องชั่วคราว หรือเบราว์เซอร์ปิดการใช้คุกกี้อยู่ EduSchedule ใช้คุกกี้เพื่อจำแผนของคุณโดยไม่ต้องสมัครสมาชิก
      </p>
      <button type="button" onClick={reset} className="press min-h-11 w-fit rounded-[4px] bg-navy px-4 font-semibold text-white">
        ลองอีกครั้ง
      </button>
    </main>
  );
}

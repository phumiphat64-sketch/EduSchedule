import type { Metadata, Viewport } from "next";
import { Sarabun } from "next/font/google";
import "./globals.css";

// Sarabun: the typeface Thai official notices are set in. Self-hosted by next/font at build time.
const sarabun = Sarabun({
  variable: "--font-sarabun",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "EduSchedule · จัดตารางเรียน",
  description: "วางแผนตารางเรียนสำหรับนักศึกษา เห็นทันทีเมื่อเวลาเรียนหรือเวลาสอบชนกัน",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#1d2b5a",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${sarabun.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}

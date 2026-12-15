import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "통합 문서1 - nunexcel",
  description: "위장 지뢰찾기입니다.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="ko"><body>{children}</body></html>;
}

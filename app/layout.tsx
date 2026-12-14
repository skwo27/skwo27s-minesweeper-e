import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "통합 문서1 - nunexcel",
  description: "스프레드시트의 셀을 열고 숫자를 단서로 지뢰를 찾아보세요.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="ko"><body>{children}</body></html>;
}

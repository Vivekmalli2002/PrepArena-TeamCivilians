import type { Metadata } from "next";
import { CbrtScreen } from "./CbrtScreen";

export const metadata: Metadata = { title: "CBRT practice" };

export default function Page() {
  return <CbrtScreen />;
}

import { Bricolage_Grotesque, Hind_Siliguri } from "next/font/google";

// 🌙 Night design letters, the same as the app: big titles in Bricolage Grotesque,
// everything else (English and Bangla) in Hind Siliguri. Both SIL Open Font License.
export const nightDisplay = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-nt-display", preload: false });
export const nightBody = Hind_Siliguri({ subsets: ["latin", "bengali"], weight: ["400", "500", "600", "700"], variable: "--font-nt-body", preload: false });

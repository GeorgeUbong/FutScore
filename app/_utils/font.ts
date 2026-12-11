import { Geist, Geist_Mono, Google_Sans_Flex, Rammetto_One } from "next/font/google";

export const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});

export const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const googleSansFlex = Google_Sans_Flex({
  subsets: ["latin"],
  variable: "--font-google-sans-flex",
});

export const rammettoOne = Rammetto_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-rammetto-one",
});

import type { Metadata } from "next";
import MyCollection from "@/components/MyCollection";

export const metadata: Metadata = {
  title: "My Collection — NIconHub",
  description:
    "Your saved icons and your own created icons on NIconHub. Export the whole collection as an SVG sprite, ZIP, or JSON manifest.",
};

export default function CollectionPage() {
  return <MyCollection />;
}

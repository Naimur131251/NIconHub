import type { Metadata } from "next";
import IconCreator from "@/components/creator/IconCreator";

export const metadata: Metadata = {
  title: "Icon Creator — NIconHub",
  description:
    "Create and customize your own unique icon with shapes, text and freehand drawing. Export SVG, PNG or a React component.",
};

export default function CreatePage() {
  return <IconCreator />;
}

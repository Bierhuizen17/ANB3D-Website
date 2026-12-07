import Image from "next/image";
import { asset } from "@/lib/site";
import "./ToolBrand.css";

export default function ToolBrand({ title }: { title: string }) {
  return (
    <header className="tool-brand">
      <Image
        className="tool-brand-logo"
        src={asset("/anb3d-logo.png")}
        width={900}
        height={739}
        alt="ANB3D – Aeron Bierhuizen, 3D Print Service"
        priority
      />
      <h1><b>ANB3D</b> {title}</h1>
      <div className="tool-brand-caption">3D PRINT SERVICE</div>
    </header>
  );
}

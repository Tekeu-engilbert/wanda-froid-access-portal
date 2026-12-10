import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Block = {
  type: "heading" | "paragraph" | "list" | "callout" | "image";
  title?: string;
  text?: string;
  items?: string[];
  image_url?: string;
  image_alt?: string;
  caption?: string;
  link_label?: string;
  link_url?: string;
};
type PageContent = { slug: string; content_blocks?: Block[] };
type Payload = { pages?: PageContent[] };

export function ManagedPageSections({ slug }: { slug: "services" | "professionnels" | "particuliers" }) {
  const [blocks, setBlocks] = useState<Block[]>([]);
  useEffect(() => {
    let active = true;
    void supabase.rpc("get_public_site_content").then(({ data, error }) => {
      if (!active || error || !data || typeof data !== "object" || Array.isArray(data)) return;
      const page = (data as unknown as Payload).pages?.find((item) => item.slug === slug);
      if (active && Array.isArray(page?.content_blocks)) setBlocks(page.content_blocks);
    });
    return () => { active = false; };
  }, [slug]);

  if (!blocks.length) return null;
  return (
    <section className="bg-white px-5 py-16 sm:px-8">
      <div className="mx-auto grid max-w-5xl gap-5">
        {blocks.map((block, index) => {
          if (block.type === "heading") return <div key={index} className="pt-4"><h2 className="text-2xl font-bold text-[#0B1F36]">{block.title}</h2>{block.text && <p className="mt-3 leading-8 text-slate-600">{block.text}</p>}</div>;
          if (block.type === "paragraph") return <p key={index} className="leading-8 text-slate-600">{block.text}</p>;
          if (block.type === "list") return <div key={index} className="rounded-2xl bg-[#F2F7FA] p-6"><h3 className="font-bold text-[#0B1F36]">{block.title}</h3><ul className="mt-3 grid gap-2">{(block.items ?? []).filter((item) => typeof item === "string" && item.trim()).map((item, i) => <li key={i} className="flex gap-2 text-sm leading-6 text-slate-700"><CheckCircle2 size={18} className="mt-1 shrink-0 text-[#087FA8]" /><span>{item}</span></li>)}</ul></div>;
          if (block.type === "callout") return <div key={index} className="rounded-2xl bg-[#0B1F36] p-7 text-white"><h3 className="text-xl font-bold">{block.title}</h3>{block.text && <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-200">{block.text}</p>}{block.link_label && block.link_url?.startsWith("/") && !block.link_url.startsWith("//") && <Link to={block.link_url as never} className="mt-5 inline-flex rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#0B1F36]">{block.link_label}</Link>}</div>;
          if (block.type === "image" && block.image_url?.startsWith("https://")) return <figure key={index}><img src={block.image_url} alt={block.image_alt || ""} loading="lazy" decoding="async" className="max-h-[30rem] w-full rounded-2xl object-cover" />{block.caption && <figcaption className="mt-2 text-sm text-slate-500">{block.caption}</figcaption>}</figure>;
          return null;
        })}
      </div>
    </section>
  );
}

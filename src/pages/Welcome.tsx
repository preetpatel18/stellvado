import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Layers3, LayoutDashboard, SlidersHorizontal } from "lucide-react";

const contact = import.meta.env.VITE_CONTACT_EMAIL?.trim() || "preetpatel1862@gmail.com";

export function Welcome() {
  return (
    <div className="min-h-screen bg-[#f4f4f5] text-[#18181b]">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-6">
        <a href="#top" className="text-lg font-black tracking-tight">Independent<span className="text-zinc-700"> / </span>Development</a>
        <nav className="flex items-center gap-5 text-sm font-medium">
          <a href="#work" className="hidden sm:inline">Work</a>
          <a href="#contact" className="hidden sm:inline">Contact</a>
          <Link to="/auth" className="rounded-full border border-[#18181b] px-4 py-2">Portal sign in</Link>
        </nav>
      </header>
      <main id="top">
        <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-20 pt-12 md:grid-cols-[1.1fr_.9fr] md:items-center md:pt-24">
          <div>
            <p className="mb-6 text-xs font-bold uppercase tracking-[.22em] text-zinc-700">Freelance web development</p>
            <h1 className="max-w-2xl text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">Software that fits the way you work.</h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#52525b]">Practical websites and tools for people and businesses, with features tailored to the work you do every day.</p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a href="#contact" className="inline-flex items-center gap-3 rounded-full bg-[#18181b] px-6 py-3 font-semibold text-white">Let’s talk <ArrowRight size={18} /></a>
              <a href="#work" className="inline-flex items-center gap-2 px-3 py-3 font-semibold">Explore the work <ArrowUpRight size={18} /></a>
            </div>
          </div>
          <div className="rounded-[2rem] bg-[#e4e4e7] p-4 shadow-xl shadow-zinc-900/10 md:rotate-2">
            <div className="rounded-[1.5rem] bg-[#27272a] p-6 text-white sm:p-8">
              <div className="flex items-center justify-between border-b border-white/20 pb-5 text-sm"><span>Built for real work</span><span>01 / 03</span></div>
              <LayoutDashboard className="mt-10 text-[#d4d4d8]" size={38} />
              <p className="mt-5 text-3xl font-semibold leading-tight">One place for the details that matter.</p>
              <div className="mt-8 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-white/10 p-4"><span className="block text-zinc-200">01</span><span className="mt-5 block">Clear workflows</span></div>
                <div className="rounded-2xl bg-white/10 p-4"><span className="block text-zinc-200">02</span><span className="mt-5 block">Useful tools</span></div>
              </div>
            </div>
          </div>
        </section>
        <section id="work" className="bg-white px-6 py-20">
          <div className="mx-auto max-w-6xl">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-zinc-700">What I can build</p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
              <h2 className="max-w-xl text-4xl font-semibold tracking-tight md:text-5xl">Made for your next idea.</h2>
              <p className="max-w-sm text-[#52525b]">From a focused website to a tool that supports a team’s daily work.</p>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              <article className="rounded-2xl bg-[#f4f4f5] p-7"><Layers3 className="text-zinc-700" /><h3 className="mt-8 text-xl font-semibold">Web experiences</h3><p className="mt-3 leading-relaxed text-[#52525b]">Clear, responsive pages that help people find what they need.</p></article>
              <article className="rounded-2xl bg-[#f4f4f5] p-7"><LayoutDashboard className="text-zinc-700" /><h3 className="mt-8 text-xl font-semibold">Operational tools</h3><p className="mt-3 leading-relaxed text-[#52525b]">Dashboards and workflows that bring everyday tasks together.</p></article>
              <article className="rounded-2xl bg-[#f4f4f5] p-7"><SlidersHorizontal className="text-zinc-700" /><h3 className="mt-8 text-xl font-semibold">Tailored features</h3><p className="mt-3 leading-relaxed text-[#52525b]">Adapt functionality to the needs of a specific store or business.</p></article>
            </div>
            <div className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-[#d4d4d8] p-7">
              <div><p className="text-xs font-bold uppercase tracking-[.2em] text-zinc-700">Featured project</p><h3 className="mt-2 text-2xl font-semibold">Operations portal</h3><p className="mt-2 text-[#52525b]">A workspace for store teams to manage their daily operations.</p></div>
              <Link to="/auth" className="inline-flex items-center gap-2 font-semibold">Open portal <ArrowUpRight size={18} /></Link>
            </div>
          </div>
        </section>
        <section id="contact" className="mx-auto max-w-6xl px-6 py-20">
          <div className="rounded-[2rem] bg-[#27272a] p-8 text-white md:flex md:items-end md:justify-between md:p-14">
            <div><p className="text-xs font-bold uppercase tracking-[.2em] text-zinc-200">Have an idea?</p><h2 className="mt-4 text-4xl font-semibold tracking-tight md:text-5xl">Let’s build something useful.</h2><p className="mt-4 max-w-xl text-zinc-100">Tell me what you need, whether it’s a new website or a feature for your business.</p></div>
            {contact ? <a className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-[#27272a]" href={`mailto:${encodeURIComponent(contact)}`}>Get in touch <ArrowUpRight size={18} /></a> : <p className="mt-8 text-sm text-zinc-100">Contact details coming soon.</p>}
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 border-t border-[#d4d4d8] px-6 py-8 text-sm text-[#52525b]"><span>Independent / Development</span><Link to="/auth">Portal sign in</Link></footer>
    </div>
  );
}

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import LoginForm from "@/components/login-form";

export const metadata = { title: "Sign in · QuietPad" };

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/workspace");

  return (
    <main className="login-page">
      <section className="login-shell">
        <div className="brand-lockup login-brand">
          <span className="brand-mark" aria-hidden="true">q</span>
          <span>quietpad</span>
        </div>
        <div className="login-copy">
          <p className="eyebrow">PRIVATE WORKSPACE</p>
          <h1>Your space to think<br />and make.</h1>
          <p className="login-description">A calm place for notes, snippets, and ideas. Sign in to continue to your private editor.</p>
        </div>
        <LoginForm />
        <p className="login-footnote"><span className="secure-dot" /> Private access · No public accounts</p>
      </section>
      <aside className="login-art" aria-hidden="true">
        <div className="art-orbit orbit-one" />
        <div className="art-orbit orbit-two" />
        <div className="art-glow" />
        <div className="art-note note-back"><span className="note-dot" /><span className="note-line short" /><span className="note-line" /><span className="note-line medium" /></div>
        <div className="art-note note-front">
          <div className="note-top"><span>untitled.ts</span><span>•••</span></div>
          <div className="fake-code"><i>01</i><b>const</b> <strong>ideas</strong> = <em>[];</em></div>
          <div className="fake-code"><i>02</i><span className="fake-indent" /><b>write</b>(<em>freely</em>);</div>
          <div className="fake-code"><i>03</i><span /></div>
          <div className="fake-code"><i>04</i><strong>save</strong>();</div>
          <div className="note-bottom"><span className="secure-dot" /> Private workspace</div>
        </div>
        <div className="art-caption"><span>01 / 01</span><span>LESS NOISE. MORE FOCUS.</span></div>
      </aside>
    </main>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import siteConfig from "@/lib/site-config.json";
import contactRaw from "@/content/contact.json";
const contact = contactRaw as unknown as import("@/lib/content").PageContent;
import { PageFrame, SectionBlocks, chromeConfig } from "@/components/site/Blocks";
import { ui } from "@/components/site/Blocks";
import { rich } from "@/components/site/Inline";

export default function ContactPage() {
  const config = chromeConfig(siteConfig);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true); setStatus(ui.contactSending);
    try {
      const res = await fetch("/api/_site/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(data)) });
      if (res.ok) { setStatus(ui.contactSent); form.reset(); }
      else setStatus(ui.contactError);
    } catch { setStatus(ui.contactError); }
    setBusy(false);
  }
  const s = contact.sections[0];
  return (
    <PageFrame config={config} path="/contact/">
      <section className="section section--band">
        <div className="container grid">
          <div className="span-7">
            <h1 className="display">{contact.h1}</h1>
            <p className="lead">{contact.heroText}</p>
            <form className="contact-form" data-tool="contact-message" data-capability="contact-message" data-operation="tool-spec" data-state={status ? (status === ui.contactSent ? "sent" : "error") : "idle"} data-shipsite-contact onSubmit={submit}>
              <div className="field"><label htmlFor="c-name">{ui.contactName}</label><input id="c-name" data-tool-input="contact-name" className="input" name="name" autoComplete="name" /></div>
              <div className="field"><label htmlFor="c-email">{ui.contactEmail}</label><input id="c-email" data-tool-input="contact-email" className="input" type="email" name="email" required autoComplete="email" /></div>
              <div className="field"><label htmlFor="c-topic">{ui.contactTopic}</label><select id="c-topic" data-tool-input="contact-topic" className="input" name="topic" defaultValue="cake"><option value="cake">{ui.topicCake}</option><option value="feature">{ui.topicFeature}</option><option value="payment">{ui.topicPayment}</option><option value="privacy">{ui.topicPrivacy}</option></select></div>
              <div className="field"><label htmlFor="c-msg">{ui.contactMessage}</label><textarea id="c-msg" data-tool-input="contact-message" className="textarea" name="message" rows={7} required maxLength={4000} /></div>
              <button className="btn btn--primary" type="submit" aria-busy={busy}>{busy ? ui.contactSending : ui.contactSend}</button>
              <p className="form-status" data-shipsite-status role="status" aria-live="polite">{status}</p>
            </form>
          </div>
          <aside className="span-4" id={s.id}>
            <h2 className="h2">{s.title}</h2>
            <p className="prose">{s.body}</p>
            <ul className="point-list">{(s.items ?? []).map((it) => <li key={it.title}><strong>{it.title}</strong><span>{rich(it.body)}</span></li>)}</ul>
          </aside>
        </div>
      </section>
      <section className="section" id={contact.sections[1].id}>
        <div className="container">
          <p className="small"><time dateTime="2026-12-09">Last updated December 9, 2026</time></p>
          <h2 className="h2">{contact.sections[1].title}</h2>
          <p className="prose">{contact.sections[1].body}</p>
          <ul className="point-list">{(contact.sections[1].items ?? []).map((it) => <li key={it.title}><strong>{it.title}</strong><span>{rich(it.body)}</span></li>)}</ul>
        </div>
      </section>
    </PageFrame>
  );
}

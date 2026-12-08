import { IconPlus } from "@/components/icons";

const REASONS = [
  { title: "Time ran out", text: "Its expiry time has passed" },
  { title: "Views used up", text: "It was opened as many times as allowed" },
  { title: "Wrong link", text: "The address is mistyped or never existed" },
];

export default function NotFound() {
  return (
    <div className="page is-centered">
      <div className="gone-head">
        <h1>This paste isn’t available</h1>
        <p className="subline">
          Expired pastes are gone for good. If you still need the text, ask whoever shared it for a new link.
        </p>
      </div>
      <section className="card stats gone-reasons" aria-labelledby="reasons-title">
        <h2 id="reasons-title" className="sr-only">Why a link stops working</h2>
        {REASONS.map((r) => (
          <div className="stat" key={r.title}>
            <h3 className="gone-reason">{r.title}</h3>
            <p className="stat-sub">{r.text}</p>
          </div>
        ))}
      </section>
      <a className="btn btn-primary" href="/">
        <IconPlus /> New paste
      </a>
    </div>
  );
}

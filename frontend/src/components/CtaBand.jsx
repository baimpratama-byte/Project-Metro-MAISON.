import { Link } from "react-router-dom";

export default function CtaBand({ title, text, children }) {
  return (
    <section className="cta">
      <div>
        <h3>{title}</h3>
        {text && <p>{text}</p>}
        {children}
      </div>
    </section>
  );
}

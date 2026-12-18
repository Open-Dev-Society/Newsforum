import Link from "next/link";
import type { ReactNode } from "react";
export function Action({
  name,
  id,
  back,
  children,
  revision,
}: {
  name: string;
  id?: number;
  back: string;
  children: ReactNode;
  revision?: number;
}) {
  return (
    <form action="/api/admin" method="post">
      <input name="action" type="hidden" value={name} />
      <input name="back" type="hidden" value={back} />
      {id && <input name="id" type="hidden" value={id} />}
      {revision && <input type="hidden" name="revision" value={revision} />}
      {children}
    </form>
  );
}
export function Title({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="desk-title">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </header>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="desk-empty">{children}</p>;
}
export function List({
  items,
}: {
  items: { href: string; title: string; note: string; status: string }[];
}) {
  return (
    <div className="desk-list">
      {items.map((item, i) => (
        <Link key={item.href + i} href={item.href}>
          <div>
            <strong>{item.title}</strong>
            <small>{item.note}</small>
          </div>
          <span>{item.status} →</span>
        </Link>
      ))}
    </div>
  );
}
export function DataTable({ labels, data }: { labels: string[]; data: ReactNode[][] }) {
  return (
    <div className="desk-scroll">
      <table>
        <thead>
          <tr>
            {labels.map((t) => (
              <th scope="col" key={t}>
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

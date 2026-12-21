import Link from "next/link";

/** The pages of the cross-part demo. */
export default function CrossIndex() {
  return (
    <ul className="p-6 flex flex-col gap-2 text-ui">
      {["reader", "table", "orders", "child"].map((p) => (
        <li key={p}>
          <Link href={`/demo/cross-114d/${p}/`}>{p}</Link>
        </li>
      ))}
    </ul>
  );
}

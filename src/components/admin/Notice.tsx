/** The one message box for "saved" and "not saved" on admin screens. */
export default function Notice({ tone = "good", children }: { tone?: "good" | "bad"; children: React.ReactNode }) {
  return tone === "good"
    ? <p className="mb-4 rounded-2 border border-brand/30 bg-brand/5 px-4 py-3 text-[15px] text-brand" role="status">{children}</p>
    : <p className="mb-4 rounded-2 border border-danger/30 bg-danger/10 px-4 py-3 text-[15px] text-danger" role="alert">{children}</p>;
}

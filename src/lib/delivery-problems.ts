export type DeliveryProblem = { id: string; name: string | null; email: string; total: number; created_at: string; why: "not-delivered" | "email" | "waiting" | "file" };

/** Paid orders whose customer may not have their files, worst first cause per order. Unpaid orders are not delivery problems. */
export async function deliveryProblems(sql: (strings: TemplateStringsArray, ...values: unknown[]) => unknown, limit: number): Promise<{ rows: DeliveryProblem[]; total: number }> {
  const rows = await sql`with p as (
      select o.id, o.name, o.email, o.total, o.created_at::text as created_at,
        case when o.status = 'paid' then 'not-delivered'
          when exists (select 1 from jsonb_array_elements(o.items) i where jsonb_array_length(case when jsonb_typeof(i->'includes') = 'array' then i->'includes' else '[]'::jsonb end) = 0
            and (coalesce(i->>'file_url','') = '' or coalesce(i->>'file_sha256','') = '')) then 'file'
          when e.state = 'manual' then 'email'
          when e.order_id is null or (e.state in ('pending','sending') and e.next_attempt_at < now() - interval '5 minutes') then 'waiting' end as why
      from orders o left join email_delivery e on e.order_id = o.id where o.status in ('paid','fulfilled') and not o.is_dev)
    select *, count(*) over ()::int as n from p where why is not null order by created_at desc limit ${limit}` as (DeliveryProblem & { n: number })[];
  return { rows, total: rows[0]?.n ?? 0 };
}

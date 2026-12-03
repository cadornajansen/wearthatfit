begin;

-- Existing receipts predate the welcome. The signed webhook opts new purchases in.
alter table public.pro_periods
  add column welcome_eligible boolean not null default false,
  add column welcome_visit uuid;

create or replace function public.complete_tier_upgrade(p_checkout_id uuid,p_order_id uuid,p_paid_at timestamptz) returns void
language plpgsql set search_path='' as $$
declare receipt public.tier_upgrade_checkouts;
begin
  select * into strict receipt from public.tier_upgrade_checkouts
    where checkout_id=p_checkout_id and fulfilled_order_id=p_order_id for update;
  if p_paid_at<receipt.starts_at or p_paid_at>=receipt.ends_at then raise exception 'Payment outside paid period'; end if;
  insert into public.pro_periods(order_id,owner_id,starts_at,ends_at,tier,subscription_id,effective_at,welcome_eligible)
    values(p_order_id,receipt.owner_id,receipt.starts_at,receipt.ends_at,'influencer',receipt.subscription_id,p_paid_at,true)
    on conflict(order_id) do nothing;
  update public.tier_upgrade_checkouts set renewal_synchronized=true where checkout_id=p_checkout_id;
end $$;

create function public.claim_member_welcome(p_owner uuid, p_visit uuid, p_expected_tier text default null) returns text
language sql security invoker set search_path='' as $$
  -- Select the current receipt first, using studio_plan's precedence. This
  -- prevents an older, unseen Pro receipt from surfacing after an upgrade.
  with current_receipt as (
    select order_id from public.pro_periods
    where owner_id=p_owner and starts_at<=now() and now()<ends_at
      and coalesce(effective_at,starts_at)<=now()
    order by starts_at desc, coalesce(effective_at,starts_at) desc,
      (tier='influencer') desc, order_id limit 1
  )
  update public.pro_periods as receipt set welcome_visit=p_visit
  from current_receipt
  where receipt.order_id=current_receipt.order_id and receipt.welcome_eligible
    and (p_expected_tier is null or receipt.tier=p_expected_tier)
    and p_visit is not null and (receipt.welcome_visit is null or receipt.welcome_visit=p_visit)
  returning receipt.tier
$$;
revoke all on function public.claim_member_welcome(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.claim_member_welcome(uuid,uuid,text) to service_role;

commit;

-- Ejecutar en Supabase > SQL Editor
create extension if not exists "pgcrypto";

create table if not exists clients (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 full_name text not null,
 dni text,
 phone text,
 address text,
 notes text,
 created_at timestamptz default now()
);

create table if not exists loans (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 client_id uuid not null references clients(id) on delete restrict,
 principal numeric(14,2) not null,
 interest_percent numeric(8,2) not null,
 interest_period text not null default 'total',
 term_days int not null,
 start_date date not null,
 status text not null default 'active' check(status in ('active','completed','cancelled')),
 created_at timestamptz default now()
);

create table if not exists installments (
 id uuid primary key default gen_random_uuid(),
 loan_id uuid not null references loans(id) on delete cascade,
 installment_number int not null,
 due_date date not null,
 scheduled_amount numeric(14,2) not null check(scheduled_amount >= 0),
 created_at timestamptz default now(),
 unique(loan_id, installment_number)
);

-- Cada cobro se guarda por separado. Así se admiten pagos parciales,
-- pagos mayores, cancelación anticipada e historial completo.
create table if not exists payment_entries (
 id uuid primary key default gen_random_uuid(),
 installment_id uuid not null references installments(id) on delete cascade,
 amount numeric(14,2) not null check(amount > 0),
 paid_at date not null default current_date,
 notes text,
 created_at timestamptz default now()
);

alter table clients enable row level security;
alter table loans enable row level security;
alter table installments enable row level security;
alter table payment_entries enable row level security;

create policy "own clients" on clients for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "own loans" on loans for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "own installments" on installments for all using (
 exists(select 1 from loans l where l.id=loan_id and l.user_id=auth.uid())
) with check (
 exists(select 1 from loans l where l.id=loan_id and l.user_id=auth.uid())
);
create policy "own payment entries" on payment_entries for all using (
 exists(select 1 from installments i join loans l on l.id=i.loan_id where i.id=installment_id and l.user_id=auth.uid())
) with check (
 exists(select 1 from installments i join loans l on l.id=i.loan_id where i.id=installment_id and l.user_id=auth.uid())
);

create index if not exists clients_dni_idx on clients(dni);
create index if not exists installments_due_date_idx on installments(due_date);
create index if not exists payment_entries_installment_idx on payment_entries(installment_id);

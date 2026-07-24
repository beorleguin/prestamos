'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import { demoClients, demoLoans } from '@/lib/demo';
import type { Client, Loan, Payment } from '@/lib/types';

const money = (value: number) => new Intl.NumberFormat('es-AR', {
  style: 'currency', currency: 'ARS', maximumFractionDigits: 0,
}).format(value);
const date = (value?: string) => value ? new Date(`${value}T12:00:00`).toLocaleDateString('es-AR') : '—';
const daysUntil = (value: string) => Math.ceil((new Date(`${value}T12:00:00`).getTime() - new Date().setHours(12, 0, 0, 0)) / 86400000);
const paymentBalance = (payment: Payment) => Math.max(0, payment.amount - payment.paidAmount);
const loanBalance = (loan: Loan) => loan.payments.reduce((sum, payment) => sum + paymentBalance(payment), 0);
const loanTotal = (loan: Loan) => loan.payments.reduce((sum, payment) => sum + payment.amount, 0);

type Status = 'paid' | 'overdue' | 'urgent' | 'warning' | 'ok';
function getStatus(payment: Payment): Status {
  if (paymentBalance(payment) <= 0) return 'paid';
  const days = daysUntil(payment.dueDate);
  if (days < 0) return 'overdue';
  if (days <= 3) return 'urgent';
  if (days <= 7) return 'warning';
  return 'ok';
}
function statusText(payment: Payment) {
  const status = getStatus(payment);
  const days = daysUntil(payment.dueDate);
  if (status === 'paid') return 'Pagado';
  if (status === 'overdue') return `Vencido hace ${Math.abs(days)} día${Math.abs(days) === 1 ? '' : 's'}`;
  if (status === 'urgent') return days === 0 ? 'Vence hoy' : `Vence en ${days} día${days === 1 ? '' : 's'}`;
  if (status === 'warning') return `Vence en ${days} días`;
  return 'Al día';
}

export default function App() {
  const [clients, setClients] = useState<Client[]>(demoClients);
  const [loans, setLoans] = useState<Loan[]>(demoLoans);
  const [screen, setScreen] = useState<'home' | 'clients' | 'finished'>('home');
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [loanModal, setLoanModal] = useState(false);
  const [paymentModal, setPaymentModal] = useState(false);
  const [search, setSearch] = useState('');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [page, setPage] = useState(1);

  const activeLoans = loans.filter((loan) => loan.status === 'active');
  const selectedLoan = loans.find((loan) => loan.id === selectedLoanId) ?? null;
  const totalLent = activeLoans.reduce((sum, loan) => sum + loan.principal, 0);
  const totalPending = activeLoans.reduce((sum, loan) => sum + loanBalance(loan), 0);
  const totalProfit = loans.reduce((sum, loan) => sum + Math.max(0, loanTotal(loan) - loan.principal), 0);
  const overdueCount = activeLoans.flatMap((loan) => loan.payments).filter((payment) => getStatus(payment) === 'overdue').length;

  const nextPayments = activeLoans
    .flatMap((loan) => loan.payments.filter((payment) => paymentBalance(payment) > 0).map((payment) => ({ loan, payment })))
    .sort((a, b) => a.payment.dueDate.localeCompare(b.payment.dueDate));

  const filteredNextPayments = nextPayments.filter(({ loan }) => {
    const client = clients.find((item) => item.id === loan.clientId);
    const term = paymentSearch.trim().toLowerCase();
    if (!term) return true;
    return `${client?.name ?? ''} ${client?.dni ?? ''} ${client?.phone ?? ''}`.toLowerCase().includes(term);
  });

  function normalize(next: Loan[]) {
    return next.map((loan) => ({ ...loan, status: loanBalance(loan) <= 0 ? 'completed' : 'active' } as Loan));
  }

  function addLoan(data: {
    clientId?: string; name: string; dni: string; phone: string;
    principal: number; interest: number; days: number; payments: number; start: string;
  }) {
    let clientId = data.clientId;
    if (!clientId) {
      clientId = crypto.randomUUID();
      setClients((current) => [{ id: clientId!, name: data.name, dni: data.dni, phone: data.phone }, ...current]);
    }
    const total = Math.round(data.principal * (1 + data.interest / 100));
    const base = Math.floor(total / data.payments);
    const plan: Payment[] = Array.from({ length: data.payments }, (_, index) => {
      const due = new Date(`${data.start}T12:00:00`);
      due.setDate(due.getDate() + Math.round((data.days / data.payments) * (index + 1)));
      return {
        id: crypto.randomUUID(), number: index + 1, dueDate: due.toISOString().slice(0, 10),
        amount: index === data.payments - 1 ? total - base * (data.payments - 1) : base,
        paidAmount: 0, entries: [],
      };
    });
    const loan: Loan = {
      id: crypto.randomUUID(), clientId, principal: data.principal, interestPercent: data.interest,
      interestPeriod: 'total', days: data.days, startDate: data.start, status: 'active', payments: plan,
    };
    setLoans((current) => [loan, ...current]);
    setLoanModal(false);
    setSelectedLoanId(loan.id);
  }

  function registerPayment(loanId: string, paymentId: string, amount: number, paidAt: string, note?: string) {
    setLoans((current) => normalize(current.map((loan) => {
      if (loan.id !== loanId) return loan;
      let remaining = amount;
      let started = false;
      const payments = loan.payments.map((payment) => {
        if (payment.id === paymentId) started = true;
        if (!started || remaining <= 0 || paymentBalance(payment) <= 0) return payment;
        const applied = Math.min(remaining, paymentBalance(payment));
        remaining -= applied;
        return {
          ...payment,
          paidAmount: payment.paidAmount + applied,
          entries: [...payment.entries, { id: crypto.randomUUID(), amount: applied, paidAt, note }],
        };
      });
      return { ...loan, payments };
    })));
    setPaymentModal(false);
  }

  function updateInstallment(loanId: string, paymentId: string, amount: number, dueDate: string) {
    setLoans((current) => normalize(current.map((loan) => loan.id !== loanId ? loan : {
      ...loan,
      payments: loan.payments.map((payment) => payment.id !== paymentId ? payment : {
        ...payment, amount: Math.max(amount, payment.paidAmount), dueDate,
      }),
    })));
  }

  if (selectedLoan) {
    const client = clients.find((item) => item.id === selectedLoan.clientId)!;
    return <>
      <ClientDetail
        loan={selectedLoan}
        client={client}
        onBack={() => setSelectedLoanId(null)}
        onPay={() => setPaymentModal(true)}
        onEdit={updateInstallment}
      />
      {paymentModal && <PaymentModal
        clients={clients}
        loans={loans}
        initialLoanId={selectedLoan.id}
        close={() => setPaymentModal(false)}
        save={registerPayment}
      />}
    </>;
  }

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1>Mis préstamos</h1>
          <p>Un control simple de clientes y pagos.</p>
        </div>
        <nav>
          <button className={screen === 'home' ? 'active' : ''} onClick={() => setScreen('home')}>Inicio</button>
          <button className={screen === 'clients' ? 'active' : ''} onClick={() => setScreen('clients')}>Clientes</button>
          <button className={screen === 'finished' ? 'active' : ''} onClick={() => setScreen('finished')}>Finalizados</button>
        </nav>
      </header>

      <main className="content">
        <section className="main-actions">
          <button className="big primary" onClick={() => setLoanModal(true)}><Plus /> Nuevo préstamo</button>
          <button className="big secondary" onClick={() => setPaymentModal(true)}><Plus /> Registrar pago</button>
        </section>

        {screen === 'home' && <>
          <section className="summary-grid">
            <Summary title="Dinero prestado" value={money(totalLent)} />
            <Summary title="Dinero pendiente" value={money(totalPending)} />
            <Summary title="Ganancia" value={money(totalProfit)} />
            <Summary title="Pagos atrasados" value={String(overdueCount)} danger={overdueCount > 0} />
          </section>

          <section className="card">
            <div className="card-title payments-title">
              <div><h2>Próximos pagos</h2><Legend /></div>
              <label className="search">
                <Search size={20} />
                <input
                  value={paymentSearch}
                  onChange={(event) => setPaymentSearch(event.target.value)}
                  placeholder="Buscar cliente, DNI o teléfono"
                />
              </label>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Cliente</th><th>Debe pagar</th><th>Fecha</th><th>Estado</th></tr></thead>
                <tbody>
                  {filteredNextPayments.slice(0, 10).map(({ loan, payment }) => {
                    const client = clients.find((item) => item.id === loan.clientId)!;
                    return <tr key={payment.id} className={`row-${getStatus(payment)}`} onClick={() => setSelectedLoanId(loan.id)}>
                      <td><strong>{client.name}</strong><small>DNI {client.dni || '—'}</small></td>
                      <td>{money(paymentBalance(payment))}</td>
                      <td>{date(payment.dueDate)}</td>
                      <td><span className={`state ${getStatus(payment)}`}>{statusText(payment)}</span></td>
                    </tr>;
                  })}
                  {filteredNextPayments.length === 0 && <tr><td colSpan={4} className="empty-cell">No se encontraron pagos.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>}

        {screen === 'clients' && <ClientsTable clients={clients} loans={loans} search={search} setSearch={(value) => { setSearch(value); setPage(1); }} page={page} setPage={setPage} open={setSelectedLoanId} />}

        {screen === 'finished' && <section className="card">
          <div className="card-title"><h2>Préstamos finalizados</h2></div>
          <div className="table-wrap"><table><thead><tr><th>Cliente</th><th>Prestado</th><th>Total pagado</th><th>Estado</th></tr></thead><tbody>
            {loans.filter((loan) => loan.status === 'completed').map((loan) => {
              const client = clients.find((item) => item.id === loan.clientId)!;
              return <tr key={loan.id} className="row-paid" onClick={() => setSelectedLoanId(loan.id)}><td><strong>{client.name}</strong><small>{client.phone}</small></td><td>{money(loan.principal)}</td><td>{money(loanTotal(loan))}</td><td><span className="state paid">Finalizado</span></td></tr>;
            })}
          </tbody></table></div>
        </section>}
      </main>

      {loanModal && <LoanModal clients={clients} close={() => setLoanModal(false)} save={addLoan} />}
      {paymentModal && <PaymentModal clients={clients} loans={loans} initialLoanId={selectedLoanId ?? undefined} close={() => setPaymentModal(false)} save={registerPayment} />}
    </div>
  );
}

function Summary({ title, value, danger }: { title: string; value: string; danger?: boolean }) {
  return <article className={`summary ${danger ? 'danger' : ''}`}><span>{title}</span><strong>{value}</strong></article>;
}

function Legend() {
  return <div className="legend"><span><i className="red" />Vencido</span><span><i className="orange" />Muy próximo</span><span><i className="yellow" />Esta semana</span><span><i className="green" />Al día</span></div>;
}

function ClientsTable({ clients, loans, search, setSearch, page, setPage, open }: {
  clients: Client[]; loans: Loan[]; search: string; setSearch: (value: string) => void;
  page: number; setPage: (page: number) => void; open: (loanId: string) => void;
}) {
  const filtered = useMemo(() => clients.filter((client) => `${client.name} ${client.dni} ${client.phone}`.toLowerCase().includes(search.toLowerCase())), [clients, search]);
  const pageSize = 5;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);
  return <section className="card">
    <div className="card-title clients-title"><h2>Clientes</h2><label className="search"><Search size={20} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre, DNI o teléfono" /></label></div>
    <div className="table-wrap"><table><thead><tr><th>Cliente</th><th>DNI</th><th>Teléfono</th><th>Debe</th><th></th></tr></thead><tbody>
      {rows.map((client) => {
        const clientLoans = loans.filter((loan) => loan.clientId === client.id && loan.status === 'active');
        const pending = clientLoans.reduce((sum, loan) => sum + loanBalance(loan), 0);
        return <tr key={client.id}><td><strong>{client.name}</strong></td><td>{client.dni || '—'}</td><td>{client.phone || '—'}</td><td>{money(pending)}</td><td><button className="view" disabled={!clientLoans[0]} onClick={() => clientLoans[0] && open(clientLoans[0].id)}>Ver</button></td></tr>;
      })}
    </tbody></table></div>
    <div className="pagination"><span>Página {page} de {pages}</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft /></button><button disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight /></button></div></div>
  </section>;
}

function ClientDetail({ loan, client, onBack, onPay, onEdit }: {
  loan: Loan; client: Client; onBack: () => void; onPay: () => void;
  onEdit: (loanId: string, paymentId: string, amount: number, dueDate: string) => void;
}) {
  const paid = loan.payments.reduce((sum, payment) => sum + payment.paidAmount, 0);
  return <div className="app"><main className="content detail">
    <button className="back" onClick={onBack}><ArrowLeft /> Volver</button>
    <section className="client-head">
      <div><h1>{client.name}</h1><p>DNI: {client.dni || '—'} · Teléfono: {client.phone || '—'}</p></div>
      <button className="big secondary" onClick={onPay}><Plus /> Registrar pago</button>
    </section>
    <section className="summary-grid detail-summary">
      <Summary title="Dinero entregado" value={money(loan.principal)} />
      <Summary title="Total a devolver" value={money(loanTotal(loan))} />
      <Summary title="Ya pagó" value={money(paid)} />
      <Summary title="Falta pagar" value={money(loanBalance(loan))} danger={loanBalance(loan) > 0} />
    </section>
    <section className="card">
      <div className="card-title"><h2>Plan de pagos</h2><Legend /></div>
      <div className="table-wrap"><table><thead><tr><th>Pago</th><th>Fecha</th><th>Debe pagar</th><th>Pagó</th><th>Falta</th><th>Estado</th><th></th></tr></thead><tbody>
        {loan.payments.map((payment) => <InstallmentRow key={payment.id} loanId={loan.id} payment={payment} onEdit={onEdit} />)}
      </tbody></table></div>
    </section>
  </main></div>;
}

function InstallmentRow({ loanId, payment, onEdit }: { loanId: string; payment: Payment; onEdit: (loanId: string, paymentId: string, amount: number, dueDate: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(String(payment.amount));
  const [dueDate, setDueDate] = useState(payment.dueDate);
  if (editing) return <tr className={`row-${getStatus(payment)}`}><td>Pago {payment.number}</td><td><input className="inline-input" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></td><td><input className="inline-input" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} /></td><td>{money(payment.paidAmount)}</td><td>{money(Math.max(0, Number(amount) - payment.paidAmount))}</td><td><span className={`state ${getStatus(payment)}`}>{statusText(payment)}</span></td><td><button className="view" onClick={() => { onEdit(loanId, payment.id, Number(amount), dueDate); setEditing(false); }}>Guardar</button></td></tr>;
  return <tr className={`row-${getStatus(payment)}`}><td><strong>Pago {payment.number}</strong></td><td>{date(payment.dueDate)}</td><td>{money(payment.amount)}</td><td>{money(payment.paidAmount)}</td><td>{money(paymentBalance(payment))}</td><td><span className={`state ${getStatus(payment)}`}>{statusText(payment)}</span></td><td><button className="view" onClick={() => setEditing(true)}>Editar</button></td></tr>;
}

function LoanModal({ clients, close, save }: { clients: Client[]; close: () => void; save: (data: { clientId?: string; name: string; dni: string; phone: string; principal: number; interest: number; days: number; payments: number; start: string }) => void }) {
  const [existing, setExisting] = useState('');
  const [form, setForm] = useState({ name: '', dni: '', phone: '', principal: '', interest: '40', days: '30', payments: '4', start: new Date().toISOString().slice(0, 10) });
  function submit(event: FormEvent) { event.preventDefault(); save({ clientId: existing || undefined, name: form.name, dni: form.dni, phone: form.phone, principal: Number(form.principal), interest: Number(form.interest), days: Number(form.days), payments: Number(form.payments), start: form.start }); }
  return <div className="modal-bg"><form className="modal" onSubmit={submit}><div className="modal-head"><h2>Nuevo préstamo</h2><button type="button" onClick={close}><X /></button></div>
    <label>Cliente ya cargado<select value={existing} onChange={(event) => setExisting(event.target.value)}><option value="">Es un cliente nuevo</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name} · DNI {client.dni}</option>)}</select></label>
    {!existing && <><label>Nombre y apellido<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><div className="two"><label>DNI<input required value={form.dni} onChange={(event) => setForm({ ...form, dni: event.target.value })} /></label><label>Teléfono<input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label></div></>}
    <div className="two"><label>Dinero entregado<input required type="number" value={form.principal} onChange={(event) => setForm({ ...form, principal: event.target.value })} /></label><label>Interés total (%)<input required type="number" value={form.interest} onChange={(event) => setForm({ ...form, interest: event.target.value })} /></label><label>Plazo en días<input required type="number" value={form.days} onChange={(event) => setForm({ ...form, days: event.target.value })} /></label><label>Cantidad de pagos<input required type="number" value={form.payments} onChange={(event) => setForm({ ...form, payments: event.target.value })} /></label></div>
    <label>Fecha de entrega<input required type="date" value={form.start} onChange={(event) => setForm({ ...form, start: event.target.value })} /></label>
    <div className="modal-actions"><button type="button" className="cancel" onClick={close}>Cancelar</button><button className="save" type="submit">Guardar préstamo</button></div>
  </form></div>;
}

function PaymentModal({ clients, loans, initialLoanId, close, save }: { clients: Client[]; loans: Loan[]; initialLoanId?: string; close: () => void; save: (loanId: string, paymentId: string, amount: number, paidAt: string, note?: string) => void }) {
  const active = loans.filter((loan) => loan.status === 'active');
  const initial = active.find((loan) => loan.id === initialLoanId) ?? active[0];
  const [loanId, setLoanId] = useState(initial?.id ?? '');
  const loan = active.find((item) => item.id === loanId);
  const pending = loan?.payments.filter((payment) => paymentBalance(payment) > 0) ?? [];
  const [paymentId, setPaymentId] = useState(pending[0]?.id ?? '');
  const selected = pending.find((payment) => payment.id === paymentId) ?? pending[0];
  const [amount, setAmount] = useState(selected ? String(paymentBalance(selected)) : '');
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  function chooseLoan(value: string) { setLoanId(value); const next = active.find((item) => item.id === value)?.payments.find((payment) => paymentBalance(payment) > 0); setPaymentId(next?.id ?? ''); setAmount(next ? String(paymentBalance(next)) : ''); }
  function submit(event: FormEvent) { event.preventDefault(); if (loan && selected) save(loan.id, selected.id, Number(amount), paidAt, note); }
  return <div className="modal-bg"><form className="modal" onSubmit={submit}><div className="modal-head"><h2>Registrar pago</h2><button type="button" onClick={close}><X /></button></div>
    <label>Cliente<select value={loanId} onChange={(event) => chooseLoan(event.target.value)}>{active.map((item) => { const client = clients.find((client) => client.id === item.clientId)!; return <option key={item.id} value={item.id}>{client.name} · Debe {money(loanBalance(item))}</option>; })}</select></label>
    <label>Cuota<select value={selected?.id ?? ''} onChange={(event) => { setPaymentId(event.target.value); const next = pending.find((item) => item.id === event.target.value); setAmount(next ? String(paymentBalance(next)) : ''); }}>{pending.map((payment) => <option key={payment.id} value={payment.id}>Pago {payment.number} · {date(payment.dueDate)} · Falta {money(paymentBalance(payment))}</option>)}</select></label>
    <label>¿Cuánto pagó?<input required type="number" value={amount} onChange={(event) => setAmount(event.target.value)} /><small>Puede ser menos, igual o más que la cuota.</small></label>
    <label>Fecha del pago<input required type="date" value={paidAt} onChange={(event) => setPaidAt(event.target.value)} /></label>
    <label>Nota (opcional)<input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ejemplo: pagó una parte" /></label>
    <div className="modal-actions"><button type="button" className="cancel" onClick={close}>Cancelar</button><button className="save" type="submit"><Check /> Guardar pago</button></div>
  </form></div>;
}

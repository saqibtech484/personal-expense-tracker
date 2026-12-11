import { useEffect, useMemo, useState } from "react";
import "./App.css";

const today = new Date().toISOString().slice(0, 10);
const initialForm = {
  title: "",
  amount: "",
  type: "expense",
  category: "Food",
  date: today,
  note: ""
};

const categories = {
  expense: ["Food", "Transport", "Shopping", "Bills", "Health", "Education", "Entertainment", "Other"],
  income: ["Salary", "Business", "Freelance", "Investment", "Gift", "Other"]
};

function money(value) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0
  }).format(value || 0);
}

export default function App() {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({ income: 0, expense: 0, balance: 0, transactionCount: 0 });
  const [form, setForm] = useState(initialForm);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadData() {
    try {
      setError("");
      const [itemsResponse, summaryResponse] = await Promise.all([
        fetch("/api/expenses"),
        fetch("/api/expenses/summary")
      ]);
      if (!itemsResponse.ok || !summaryResponse.ok) throw new Error("Could not load data from server.");
      setItems(await itemsResponse.json());
      setSummary(await summaryResponse.json());
    } catch (err) {
      setError(`${err.message} Make sure the backend and MongoDB are running.`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  const visibleItems = useMemo(() => items.filter((item) => {
    const matchesType = filter === "all" || item.type === filter;
    const matchesSearch = `${item.title} ${item.category}`.toLowerCase().includes(search.toLowerCase());
    return matchesType && matchesSearch;
  }), [items, filter, search]);

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "type" ? { category: categories[value][0] } : {})
    }));
  }

  async function submitForm(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save transaction.");
      setForm(initialForm);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeItem(id) {
    if (!window.confirm("Delete this transaction?")) return;
    try {
      const response = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not delete transaction.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">PERSONAL FINANCE</p>
          <h1>Expense Tracker</h1>
          <p className="subtitle">Know where your money goes. Make every rupee count.</p>
        </div>
        <span className="status"><i /> Live dashboard</span>
      </header>

      {error && <div className="alert" role="alert">{error}</div>}

      <section className="summary-grid" aria-label="Financial summary">
        <article className="summary-card balance">
          <span>Total balance</span><strong>{money(summary.balance)}</strong>
          <small>Income minus expenses</small>
        </article>
        <article className="summary-card">
          <span>Total income</span><strong className="positive">{money(summary.income)}</strong>
          <small>Money received</small>
        </article>
        <article className="summary-card">
          <span>Total expenses</span><strong className="negative">{money(summary.expense)}</strong>
          <small>Money spent</small>
        </article>
        <article className="summary-card">
          <span>Transactions</span><strong>{summary.transactionCount}</strong>
          <small>All recorded entries</small>
        </article>
      </section>

      <section className="content-grid">
        <form className="panel form-panel" onSubmit={submitForm}>
          <div className="panel-heading">
            <div><p className="eyebrow">NEW ENTRY</p><h2>Add transaction</h2></div>
            <span className="plus">+</span>
          </div>

          <label>Transaction title
            <input name="title" value={form.title} onChange={updateForm} placeholder="e.g. Grocery shopping" maxLength="80" required />
          </label>

          <div className="two-columns">
            <label>Amount (PKR)
              <input name="amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={updateForm} placeholder="2500" required />
            </label>
            <label>Type
              <select name="type" value={form.type} onChange={updateForm}>
                <option value="expense">Expense</option><option value="income">Income</option>
              </select>
            </label>
          </div>

          <div className="two-columns">
            <label>Category
              <select name="category" value={form.category} onChange={updateForm}>
                {categories[form.type].map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label>Date
              <input name="date" type="date" value={form.date} onChange={updateForm} required />
            </label>
          </div>

          <label>Note <span className="optional">(optional)</span>
            <textarea name="note" value={form.note} onChange={updateForm} placeholder="Add a short note..." rows="3" maxLength="300" />
          </label>
          <button className="primary-button" disabled={saving}>{saving ? "Saving..." : "Add transaction"}</button>
        </form>

        <section className="panel transactions-panel">
          <div className="panel-heading list-heading">
            <div><p className="eyebrow">YOUR ACTIVITY</p><h2>Transactions</h2></div>
            <span className="count">{visibleItems.length} shown</span>
          </div>
          <input className="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title or category..." aria-label="Search transactions" />
          <div className="filters" role="group" aria-label="Filter transactions">
            {["all", "income", "expense"].map((value) => (
              <button key={value} className={filter === value ? "filter active" : "filter"} onClick={() => setFilter(value)}>
                {value[0].toUpperCase() + value.slice(1)}
              </button>
            ))}
          </div>

          {loading ? <p className="empty">Loading transactions...</p> :
            visibleItems.length === 0 ? <div className="empty"><span>◎</span><strong>No transactions found</strong><p>Add your first transaction using the form.</p></div> :
            <div className="transaction-list">
              {visibleItems.map((item) => (
                <article className="transaction" key={item._id}>
                  <div className={`transaction-icon ${item.type}`}>{item.type === "income" ? "↙" : "↗"}</div>
                  <div className="transaction-info">
                    <strong>{item.title}</strong>
                    <span>{item.category} · {new Date(item.date).toLocaleDateString()}</span>
                    {item.note && <small>{item.note}</small>}
                  </div>
                  <strong className={item.type === "income" ? "positive" : "negative"}>
                    {item.type === "income" ? "+" : "−"}{money(item.amount)}
                  </strong>
                  <button className="delete-button" onClick={() => removeItem(item._id)} aria-label={`Delete ${item.title}`} title="Delete">×</button>
                </article>
              ))}
            </div>
          }
        </section>
      </section>
      <footer>Personal Expense Tracker · Built with React, Express and MongoDB</footer>
    </main>
  );
}

import mongoose from "mongoose";
import Expense from "../models/Expense.js";

export async function getExpenses(req, res, next) {
  try {
    const { type, category, search, from, to } = req.query;
    const filter = {};
    if (type && ["income", "expense"].includes(type)) filter.type = type;
    if (category) filter.category = category;
    if (search) filter.title = { $regex: search, $options: "i" };
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = new Date(`${from}T00:00:00.000Z`);
      if (to) filter.date.$lte = new Date(`${to}T23:59:59.999Z`);
    }
    const expenses = await Expense.find(filter).sort({ date: -1, createdAt: -1 });
    res.json(expenses);
  } catch (error) {
    next(error);
  }
}

export async function createExpense(req, res, next) {
  try {
    const { title, amount, type, category, date, note } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: "Please enter a title." });
    }
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ message: "Amount must be a number greater than zero." });
    }
    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({ message: "Choose income or expense." });
    }
    if (!category || !String(category).trim()) {
      return res.status(400).json({ message: "Please choose a category." });
    }
    const item = await Expense.create({
      title: String(title).trim(),
      amount: Number(amount),
      type,
      category: String(category).trim(),
      date: date ? new Date(date) : new Date(),
      note: note || ""
    });
    res.status(201).json(item);
  } catch (error) {
    next(error);
  }
}

export async function updateExpense(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid expense ID." });
    }
    const updates = { ...req.body };
    if (updates.amount !== undefined) updates.amount = Number(updates.amount);
    const item = await Expense.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true
    });
    if (!item) return res.status(404).json({ message: "Expense not found." });
    res.json(item);
  } catch (error) {
    next(error);
  }
}

export async function deleteExpense(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid expense ID." });
    }
    const item = await Expense.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: "Expense not found." });
    res.json({ message: "Transaction deleted successfully." });
  } catch (error) {
    next(error);
  }
}

export async function getSummary(_req, res, next) {
  try {
    const result = await Expense.aggregate([
      {
        $group: {
          _id: "$type",
          total: { $sum: "$amount" },
          count: { $sum: 1 }
        }
      }
    ]);
    const summary = { income: 0, expense: 0, transactionCount: 0 };
    for (const row of result) {
      summary[row._id] = row.total;
      summary.transactionCount += row.count;
    }
    summary.balance = summary.income - summary.expense;
    res.json(summary);
  } catch (error) {
    next(error);
  }
}

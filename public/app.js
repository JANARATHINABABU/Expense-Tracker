const API_BASE = '/api';
const AUTH_URL = `${API_BASE}/auth`;
const TRANSACTIONS_URL = `${API_BASE}/transactions`;

let isLoginMode = true;
let isSwitchingAuth = false;

const authContainer = document.getElementById('auth-container');
const dashboardContainer = document.getElementById('dashboard-container');
const authCardBox = document.getElementById('auth-card-box');
const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const authBtn = document.getElementById('auth-btn');
const switchText = document.getElementById('switch-text');
const switchBtn = document.getElementById('switch-btn');
const passwordLabel = document.getElementById('password-label');
const passwordInput = document.getElementById('password');
const confirmPasswordGroup = document.getElementById('confirm-password-group');
const confirmPasswordInput = document.getElementById('confirm-password');

const togglePasswordBtn = document.getElementById('toggle-password');
const toggleConfirmPasswordBtn = document.getElementById('toggle-confirm-password');

const logoutBtn = document.getElementById('logout-btn');
const userDisplay = document.getElementById('user-display');
const transactionForm = document.getElementById('transaction-form');
const transactionList = document.getElementById('transaction-list');

const totalBalanceEl = document.getElementById('total-balance');
const totalIncomeEl = document.getElementById('total-income');
const totalExpenseEl = document.getElementById('total-expense');

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAuthHeaders(includeJson = false) {
  const token = localStorage.getItem('token');
  const headers = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function parseResponse(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

togglePasswordBtn.addEventListener('click', () => {
  passwordInput.type = passwordInput.type === 'password' ? 'text' : 'password';
});

toggleConfirmPasswordBtn.addEventListener('click', () => {
  confirmPasswordInput.type = confirmPasswordInput.type === 'password' ? 'text' : 'password';
});

switchBtn.addEventListener('click', (e) => {
  e.preventDefault();
  if (isSwitchingAuth) return;
  isSwitchingAuth = true;

  authCardBox.classList.remove('page-turn-in');
  authCardBox.classList.add('page-turn-out');

  setTimeout(() => {
    isLoginMode = !isLoginMode;

    authTitle.textContent = isLoginMode ? 'Login' : 'Create Account';
    passwordLabel.textContent = isLoginMode ? 'Password' : 'New Password';
    authBtn.textContent = isLoginMode ? 'Login' : 'Register';
    switchText.textContent = isLoginMode ? "Don't have an account?" : 'Already have an account?';
    switchBtn.textContent = isLoginMode ? 'Register' : 'Login';

    confirmPasswordGroup.classList.toggle('hidden', isLoginMode);
    confirmPasswordInput.required = !isLoginMode;
    authForm.reset();

    authCardBox.classList.remove('page-turn-out');
    authCardBox.classList.add('page-turn-in');

    setTimeout(() => {
      authCardBox.classList.remove('page-turn-in');
      isSwitchingAuth = false;
    }, 350);
  }, 350);
});

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = passwordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  if (!isLoginMode && password !== confirmPassword) {
    alert('Passwords do not match!');
    return;
  }

  const endpoint = isLoginMode ? '/login' : '/register';
  authBtn.disabled = true;

  try {
    const res = await fetch(`${AUTH_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await parseResponse(res);
    if (!res.ok) throw new Error(data.error || 'Authentication failed');

    if (isLoginMode) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('username', data.username);
      loadDashboard(data.username);
    } else {
      alert('Registration successful! Please login.');
      switchBtn.click();
    }
  } catch (err) {
    alert(err.message);
  } finally {
    authBtn.disabled = false;
  }
});

logoutBtn.addEventListener('click', () => {
  localStorage.clear();
  document.body.classList.remove('dashboard-mode');
  dashboardContainer.classList.add('hidden');
  authContainer.classList.remove('hidden');
});

function loadDashboard(username) {
  document.body.classList.add('dashboard-mode');
  authContainer.classList.add('hidden');
  dashboardContainer.classList.remove('hidden');
  userDisplay.textContent = username;
  document.getElementById('date').valueAsDate = new Date();
  fetchTransactions();
}

async function fetchTransactions() {
  try {
    const res = await fetch(TRANSACTIONS_URL, {
      headers: getAuthHeaders(false)
    });
    if (res.status === 401 || res.status === 403) {
      logoutBtn.click();
      return;
    }
    const data = await parseResponse(res);
    if (!res.ok) throw new Error(data.error || 'Failed to load transactions');
    renderTransactions(Array.isArray(data) ? data : []);
  } catch (err) {
    alert(err.message);
  }
}

transactionForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const newTx = {
    title: document.getElementById('title').value.trim(),
    amount: parseFloat(document.getElementById('amount').value),
    type: document.getElementById('type').value,
    category: document.getElementById('category').value.trim(),
    date: document.getElementById('date').value
  };

  try {
    const res = await fetch(TRANSACTIONS_URL, {
      method: 'POST',
      headers: getAuthHeaders(true),
      body: JSON.stringify(newTx)
    });
    const data = await parseResponse(res);
    if (!res.ok) throw new Error(data.error || 'Failed to add transaction');
    transactionForm.reset();
    document.getElementById('date').valueAsDate = new Date();
    fetchTransactions();
  } catch (err) {
    alert(err.message);
  }
});

async function deleteTransaction(id) {
  try {
    const res = await fetch(`${TRANSACTIONS_URL}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(false)
    });
    const data = await parseResponse(res);
    if (!res.ok) throw new Error(data.error || 'Failed to delete transaction');
    fetchTransactions();
  } catch (err) {
    alert(err.message);
  }
}

function renderTransactions(transactions) {
  transactionList.innerHTML = '';
  let income = 0;
  let expense = 0;

  transactions.forEach((tx) => {
    const amount = Number(tx.amount) || 0;
    const type = tx.type === 'income' ? 'income' : 'expense';
    if (type === 'income') income += amount;
    else expense += amount;

    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${escapeHtml(tx.date)}</td>
      <td>${escapeHtml(tx.title)}</td>
      <td>${escapeHtml(tx.category)}</td>
      <td class="${type === 'income' ? 'income-text' : 'expense-text'}">${type.toUpperCase()}</td>
      <td class="${type === 'income' ? 'income-text' : 'expense-text'}">${type === 'income' ? '+' : '-'}₹${amount.toFixed(2)}</td>
      <td><button type="button" class="btn btn-danger" onclick="deleteTransaction('${escapeHtml(tx.id)}')">Delete</button></td>
    `;
    transactionList.appendChild(row);
  });

  totalIncomeEl.textContent = `₹${income.toFixed(2)}`;
  totalExpenseEl.textContent = `₹${expense.toFixed(2)}`;
  totalBalanceEl.textContent = `₹${(income - expense).toFixed(2)}`;
}

window.onload = () => {
  const token = localStorage.getItem('token');
  const username = localStorage.getItem('username');
  if (token && username) loadDashboard(username);
};

const rawApiBase = (import.meta.env.VITE_API_BASE_URL || '/api').trim().replace(/\/+$/, '');
const API_BASE =
  rawApiBase.startsWith('http') && !rawApiBase.endsWith('/api')
    ? `${rawApiBase}/api`
    : rawApiBase;

const USER_KEY = 'rfp_user';

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY)) || null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
}

const GEMINI_KEY_STORAGE = 'rfp_gemini_key';
const GEMINI_MODEL_STORAGE = 'rfp_gemini_model';

export function getStoredGeminiKey() {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setStoredGeminiKey(key) {
  const cleaned = (key || '').trim();
  if (cleaned) localStorage.setItem(GEMINI_KEY_STORAGE, cleaned);
  else localStorage.removeItem(GEMINI_KEY_STORAGE);
}

export function getStoredGeminiModel() {
  try {
    return localStorage.getItem(GEMINI_MODEL_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setStoredGeminiModel(model) {
  const cleaned = (model || '').trim();
  if (cleaned) localStorage.setItem(GEMINI_MODEL_STORAGE, cleaned);
  else localStorage.removeItem(GEMINI_MODEL_STORAGE);
}

async function request(method, path, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  const user = getStoredUser();
  if (user?.token) {
    headers.Authorization = `Bearer ${user.token}`;
  }
  const geminiKey = getStoredGeminiKey();
  const geminiModel = getStoredGeminiModel();
  if (path.startsWith('/ai/') || path.startsWith('/proposals/')) {
    if (geminiKey) headers['X-Gemini-Api-Key'] = geminiKey;
    if (geminiModel) headers['X-Gemini-Model'] = geminiModel;
  }

  const opts = { method, headers, credentials: 'include' };
  if (body !== null) {
    opts.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, opts);
  } catch {
    throw {
      network: true,
      message: 'Cannot reach the server. Make sure the Flask backend is running.',
    };
  }

  if (res.status === 204) {
    return { ok: true };
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : {};

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      setStoredUser(null);
      window.dispatchEvent(new Event('rfp:unauthorized'));
    }
    throw {
      status: res.status,
      message: data.error || data.message || `HTTP ${res.status}`,
      data,
    };
  }

  return data;
}

export function qs(params = {}) {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') p.set(k, v);
  });
  const str = p.toString();
  return str ? `?${str}` : '';
}

export const AuthAPI = {
  async register(payload) {
    const res = await request('POST', '/auth/register', payload);
    if (res.data?.token) {
      setStoredUser({ ...res.data.user, token: res.data.token });
    }
    return res;
  },
  async login(email, password) {
    const res = await request('POST', '/auth/login', { email, password });
    if (res.data?.token) {
      setStoredUser({ ...res.data.user, token: res.data.token });
    }
    return res;
  },
  async logout() {
    try {
      await request('POST', '/auth/logout', {});
    } catch {
      // ignore network/session errors during logout
    }
    setStoredUser(null);
  },
  async me() {
    const res = await request('GET', '/auth/me');
    return res.data;
  },
};

export const FundingAPI = {
  list(params = {}) {
    return request('GET', `/funding/${qs(params)}`);
  },
  async get(id) {
    const res = await request('GET', `/funding/${id}`);
    return res.data;
  },
  save(id) {
    return request('POST', `/funding/${id}/save`, {});
  },
  unsave(id) {
    return request('DELETE', `/funding/${id}/save`);
  },
  getSaved(params = {}) {
    return request('GET', `/funding/saved${qs(params)}`);
  },
  async getDomains() {
    const res = await request('GET', '/funding/domains');
    return res.data;
  },
};

export const ProposalAPI = {
  list(params = {}) {
    return request('GET', `/proposals/${qs(params)}`);
  },
  async get(id) {
    const res = await request('GET', `/proposals/${id}`);
    return res.data;
  },
  async create(payload) {
    const res = await request('POST', '/proposals/', payload);
    return res.data;
  },
  async update(id, payload) {
    const res = await request('PUT', `/proposals/${id}`, payload);
    return res.data;
  },
  remove(id) {
    return request('DELETE', `/proposals/${id}`);
  },
  async submit(id) {
    const res = await request('POST', `/proposals/${id}/submit`, {});
    return res.data;
  },
  async generate(id) {
    const res = await request('POST', `/proposals/${id}/generate`, {});
    return res.data;
  },
  async exportText(id) {
    const user = getStoredUser();
    const headers = user?.token ? { Authorization: `Bearer ${user.token}` } : {};
    const res = await fetch(`${API_BASE}/proposals/${id}/export-text`, { headers });
    if (!res.ok) throw { status: res.status, message: 'Export failed.' };
    const blob = await res.blob();
    const fname =
      res.headers.get('Content-Disposition')?.match(/filename="(.+)"/)?.[1] ||
      `proposal_${id}.txt`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return { ok: true, filename: fname };
  },
};

export const DashboardAPI = {
  async stats() {
    const res = await request('GET', '/dashboard/stats');
    return res.data;
  },
  async recommended(limit = 6) {
    const res = await request('GET', `/dashboard/recommended?limit=${limit}`);
    return res.data;
  },
  async upcomingDeadlines(limit = 5) {
    const res = await request('GET', `/dashboard/upcoming-deadlines?limit=${limit}`);
    return res.data;
  },
  async activity(limit = 10) {
    const res = await request('GET', `/dashboard/activity?limit=${limit}`);
    return res.data;
  },
  checkDeadlines() {
    return request('POST', '/dashboard/check-deadlines', {});
  },
};

export const ProfileAPI = {
  async get() {
    const res = await request('GET', '/profile/');
    return res.data;
  },
  async update(payload) {
    const res = await request('PUT', '/profile/', payload);
    if (res.data) {
      const current = getStoredUser() || {};
      setStoredUser({ ...res.data, token: current.token });
    }
    return res.data;
  },
  changePassword(currentPassword, newPassword) {
    return request('PUT', '/profile/password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
  },
  deleteAccount(password) {
    return request('DELETE', '/profile/', { password });
  },
};

export const AIApi = {
  async status() {
    const res = await request('GET', '/ai/status');
    return res.data;
  },
  async verifyKey(apiKey = '') {
    const res = await request('POST', '/ai/verify-key', { api_key: apiKey });
    return res.data;
  },
  async generateProposal(payload) {
    const res = await request('POST', '/ai/generate-proposal', payload);
    return res.data;
  },
  async recommend(query, topN = 10) {
    const res = await request('POST', '/ai/recommend', { query, top_n: topN });
    return res.data;
  },
  async analyzeProposal(payload) {
    const res = await request('POST', '/ai/analyze-proposal', payload);
    return res.data;
  },
  async classifyDomain(text) {
    const res = await request('POST', '/ai/classify-domain', { text });
    return res.data;
  },
  async chat(message, history = [], context = null) {
    const res = await request('POST', '/ai/chat', { message, history, context });
    return res.data;
  },
};

export const NotificationApi = {
  list(params = {}) {
    return request('GET', `/notifications/${qs(params)}`);
  },
  async unreadCount() {
    const res = await request('GET', '/notifications/unread-count');
    return res.data?.unread_count ?? 0;
  },
  markRead(id) {
    return request('PUT', `/notifications/${id}/read`, {});
  },
  markAllRead() {
    return request('PUT', '/notifications/read-all', {});
  },
  remove(id) {
    return request('DELETE', `/notifications/${id}`);
  },
};

export const AdminApi = {
  async stats() {
    const res = await request('GET', '/admin/stats');
    return res.data;
  },
  listUsers(params = {}) {
    return request('GET', `/admin/users${qs(params)}`);
  },
  async updateUser(id, payload) {
    const res = await request('PUT', `/admin/users/${id}`, payload);
    return res.data;
  },
  deactivateUser(id) {
    return request('DELETE', `/admin/users/${id}`);
  },
  listFunding(params = {}) {
    return request('GET', `/admin/funding${qs(params)}`);
  },
  async createFunding(payload) {
    const res = await request('POST', '/admin/funding', payload);
    return res.data;
  },
  async updateFunding(id, payload) {
    const res = await request('PUT', `/admin/funding/${id}`, payload);
    return res.data;
  },
  deleteFunding(id) {
    return request('DELETE', `/admin/funding/${id}`);
  },
  listProposals(params = {}) {
    return request('GET', `/admin/proposals${qs(params)}`);
  },
  async updateProposalStatus(id, status) {
    const res = await request('PUT', `/admin/proposals/${id}/status`, { status });
    return res.data;
  },
};

export const PublicationAPI = {
  async list(params = {}) {
    const res = await request('GET', `/publications/${qs(params)}`);
    return res.data || [];
  },
  async create(payload) {
    const res = await request('POST', '/publications/', payload);
    return res.data;
  },
  async update(id, payload) {
    const res = await request('PUT', `/publications/${id}`, payload);
    return res.data;
  },
  remove(id) {
    return request('DELETE', `/publications/${id}`);
  },
};

// DualCore Domain - Frontend Application
console.log('app.js loaded');

const App = {
  token: null,
  currentUser: null,
  currentTab: 'work',

  // API call helper
  async apiCall(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': this.token ? 'Bearer ' + this.token : ''
    };
    
    const res = await fetch(endpoint, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body || null
    });
    
    if (!res.ok) {
      const error = await res.text();
      throw new Error(error);
    }
    return res.json();
  },

  // Authentication
  async login() {
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    try {
      const data = await this.apiCall('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: username, password: password })
      });
      this.token = data.token;
      this.currentUser = data.user;
      localStorage.setItem('token', this.token);
      localStorage.setItem('user', JSON.stringify(this.currentUser));
      this.showDashboard();
      this.loadDashboardData();
    } catch(err) {
      alert('Login failed: ' + err.message);
    }
  },

  async register() {
    const username = document.getElementById('regUsername').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;
    try {
      const data = await this.apiCall('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username: username, email: email, password: password })
      });
      this.token = data.token;
      this.currentUser = data.user;
      localStorage.setItem('token', this.token);
      localStorage.setItem('user', JSON.stringify(this.currentUser));
      this.showDashboard();
      this.loadDashboardData();
    } catch(err) {
      alert('Registration failed: ' + err.message);
    }
  },

  showRegister() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('registerScreen').style.display = 'block';
  },

  showLogin() {
    document.getElementById('registerScreen').style.display = 'none';
    document.getElementById('loginScreen').style.display = 'block';
  },

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.token = null;
    this.currentUser = null;
    document.getElementById('dashboard').style.display = 'none';
    document.getElementById('loginScreen').style.display = 'block';
    document.getElementById('loginUsername').value = '';
    document.getElementById('loginPassword').value = '';
  },

  showDashboard() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('registerScreen').style.display = 'none';
    document.getElementById('dashboard').style.display = 'block';
    document.getElementById('userBadge').innerHTML = '👤 ' + this.currentUser.username;
  },

  // Tabs
  showTab(tab) {
    this.currentTab = tab;
    document.getElementById('workSection').style.display = tab === 'work' ? 'block' : 'none';
    document.getElementById('playSection').style.display = tab === 'play' ? 'block' : 'none';
    
    const workBtn = document.getElementById('tabWorkBtn');
    const playBtn = document.getElementById('tabPlayBtn');
    
    if (tab === 'work') {
      workBtn.style.background = 'rgba(0,255,255,0.2)';
      playBtn.style.background = 'transparent';
    } else {
      workBtn.style.background = 'transparent';
      playBtn.style.background = 'rgba(0,255,255,0.2)';
      this.loadMusicAndEbooks();
      this.loadApps();
    }
  },

  // Dashboard data
  async loadDashboardData() {
    await this.loadLeads();
    await this.loadStats();
  },

  async loadStats() {
    try {
      const stats = await this.apiCall('/api/work/stats');
      let statsHtml = '<div class="stats-grid">';
      statsHtml += '<div class="dashboard-card">📊 Total Leads: ' + (stats.total_leads || 0) + '</div>';
      statsHtml += '<div class="dashboard-card">🆕 New: ' + (stats.new_leads || 0) + '</div>';
      statsHtml += '<div class="dashboard-card">📞 Contacted: ' + (stats.contacted || 0) + '</div>';
      statsHtml += '<div class="dashboard-card">💰 Avg Budget: $' + Math.round(stats.avg_budget || 0).toLocaleString() + '</div>';
      statsHtml += '</div>';
      document.getElementById('statsRow').innerHTML = statsHtml;
    } catch(e) {
      console.error(e);
    }
  },

  async loadLeads() {
    try {
      const leads = await this.apiCall('/api/work/leads');
      let leadsHtml = '';
      for (let i = 0; i < leads.length; i++) {
        const lead = leads[i];
        leadsHtml += '<div class="dashboard-card">';
        leadsHtml += '<div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px;">';
        leadsHtml += '<strong>' + this.escapeHtml(lead.name) + '</strong>';
        leadsHtml += '<span class="status-badge" style="background: ' + (lead.status === 'new' ? 'rgba(0,255,255,0.2)' : 'rgba(255,0,255,0.2)') + '">' + lead.status + '</span>';
        leadsHtml += '</div>';
        leadsHtml += '<div>📧 ' + this.escapeHtml(lead.email) + ' | 📞 ' + this.escapeHtml(lead.phone) + '</div>';
        leadsHtml += '<div>🏠 ' + this.escapeHtml(lead.property_interest || 'Any') + ' | 💰 $' + (lead.budget ? lead.budget.toLocaleString() : 'N/A') + '</div>';
        leadsHtml += '<div style="margin-top: 10px;">';
        leadsHtml += '<select onchange="window.app.updateStatus(' + lead.id + ', this.value)">';
        leadsHtml += '<option value="new" ' + (lead.status === 'new' ? 'selected' : '') + '>New</option>';
        leadsHtml += '<option value="contacted" ' + (lead.status === 'contacted' ? 'selected' : '') + '>Contacted</option>';
        leadsHtml += '<option value="closed" ' + (lead.status === 'closed' ? 'selected' : '') + '>Closed</option>';
        leadsHtml += '</select>';
        leadsHtml += '</div></div>';
      }
      if (leads.length === 0) {
        leadsHtml = '<div class="glass" style="padding: 20px;">✨ No leads yet. Capture your first lead!</div>';
      }
      document.getElementById('leadsList').innerHTML = leadsHtml;
    } catch(e) {
      console.error(e);
    }
  },

  async addLead() {
    const lead = {
      name: document.getElementById('leadName').value,
      email: document.getElementById('leadEmail').value,
      phone: document.getElementById('leadPhone').value,
      property_interest: document.getElementById('leadInterest').value,
      budget: parseFloat(document.getElementById('leadBudget').value)
    };
    try {
      await this.apiCall('/api/work/leads', { method: 'POST', body: JSON.stringify(lead) });
      alert('Lead captured successfully!');
      this.loadLeads();
      this.loadStats();
      document.getElementById('leadName').value = '';
      document.getElementById('leadEmail').value = '';
      document.getElementById('leadPhone').value = '';
      document.getElementById('leadInterest').value = '';
      document.getElementById('leadBudget').value = '';
    } catch(e) {
      alert('Error: ' + e.message);
    }
  },

  async updateStatus(id, status) {
    try {
      await this.apiCall('/api/work/leads/' + id + '/status', { method: 'PUT', body: JSON.stringify({ status: status }) });
      this.loadLeads();
    } catch(e) {
      alert('Update failed');
    }
  },

  // Music
  async uploadMusic() {
    const formData = new FormData();
    formData.append('title', document.getElementById('trackTitle').value);
    formData.append('artist', document.getElementById('trackArtist').value);
    formData.append('track', document.getElementById('trackFile').files[0]);
    try {
      const res = await fetch('/api/play/music/upload', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + this.token },
        body: formData
      });
      if (res.ok) {
        alert('Track uploaded successfully!');
        this.loadMusicAndEbooks();
        document.getElementById('trackTitle').value = '';
        document.getElementById('trackArtist').value = '';
        document.getElementById('trackFile').value = '';
      } else {
        alert('Upload failed');
      }
    } catch(e) {
      alert('Upload failed: ' + e.message);
    }
  },

  async deleteTrack(id) {
    if (!confirm('Are you sure you want to delete this track?')) return;
    try {
      await fetch('/api/play/music/' + id, {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer ' + this.token }
      });
      alert('Track deleted successfully!');
      this.loadMusicAndEbooks();
    } catch(e) {
      alert('Delete failed: ' + e.message);
    }
  },

  renderMusicList(music) {
    let musicHtml = '';
    for (let i = 0; i < music.length; i++) {
      const t = music[i];
      musicHtml += '<div class="dashboard-card">';
      musicHtml += '<div style="display: flex; justify-content: space-between; align-items: start;">';
      musicHtml += '<div style="flex: 1;">';
      musicHtml += '🎵 <strong>' + this.escapeHtml(t.title) + '</strong> by ' + this.escapeHtml(t.artist);
      if (!t.exists) musicHtml += '<span style="color: #f00; margin-left: 10px;">[FILE MISSING]</span>';
      musicHtml += '<div style="font-size: 12px; opacity: 0.7;">' + t.filename + ' | ' + (t.size ? (t.size / 1024 / 1024).toFixed(2) + ' MB' : '') + '</div>';
      musicHtml += '<audio controls src="' + t.file_path + '" style="width: 100%; margin-top: 8px;"></audio>';
      musicHtml += '</div>';
      musicHtml += '<button class="btn-neon btn-small" onclick="window.app.deleteTrack(' + t.id + ')" style="margin-left: 15px; background: rgba(255,0,0,0.2); border-color: #f00;">DELETE</button>';
      musicHtml += '</div></div>';
    }
    
    if (music.length === 0) {
      musicHtml = '<div class="glass" style="padding: 15px;">🎵 No tracks yet. Upload your music!</div>';
    }
    document.getElementById('musicList').innerHTML = musicHtml;
  },

  // Ebooks
  async uploadEbook() {
    const formData = new FormData();
    formData.append('title', document.getElementById('ebookTitle').value);
    formData.append('author', document.getElementById('ebookAuthor').value);
    formData.append('ebook', document.getElementById('ebookFile').files[0]);
    try {
      const res = await fetch('/api/play/ebooks/upload', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + this.token },
        body: formData
      });
      if (res.ok) {
        alert('Ebook added successfully!');
        this.loadMusicAndEbooks();
        document.getElementById('ebookTitle').value = '';
        document.getElementById('ebookAuthor').value = '';
        document.getElementById('ebookFile').value = '';
      } else {
        alert('Upload failed');
      }
    } catch(e) {
      alert('Upload failed: ' + e.message);
    }
  },

  async deleteEbook(id) {
    if (!confirm('Are you sure you want to delete this ebook?')) return;
    try {
      await fetch('/api/play/ebooks/' + id, {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer ' + this.token }
      });
      alert('Ebook deleted successfully!');
      this.loadMusicAndEbooks();
    } catch(e) {
      alert('Delete failed: ' + e.message);
    }
  },

  renderEbookList(ebooks) {
    let ebookHtml = '';
    for (let i = 0; i < ebooks.length; i++) {
      const b = ebooks[i];
      ebookHtml += '<div class="dashboard-card">';
      ebookHtml += '<div style="display: flex; justify-content: space-between; align-items: center;">';
      ebookHtml += '<div style="flex: 1;">';
      ebookHtml += '📖 <strong>' + this.escapeHtml(b.title) + '</strong> by ' + this.escapeHtml(b.author);
      if (!b.exists) ebookHtml += '<span style="color: #f00; margin-left: 10px;">[FILE MISSING]</span>';
      ebookHtml += '<div style="font-size: 12px; opacity: 0.7;">' + b.filename + ' | ' + (b.size ? (b.size / 1024 / 1024).toFixed(2) + ' MB' : '') + '</div>';
      ebookHtml += '<div><a href="' + b.file_path + '" target="_blank">Read / Download</a></div>';
      ebookHtml += '</div>';
      ebookHtml += '<button class="btn-neon btn-small" onclick="window.app.deleteEbook(' + b.id + ')" style="margin-left: 15px; background: rgba(255,0,0,0.2); border-color: #f00;">DELETE</button>';
      ebookHtml += '</div></div>';
    }
    
    if (ebooks.length === 0) {
      ebookHtml = '<div class="glass" style="padding: 15px;">📚 No ebooks yet. Add your library!</div>';
    }
    document.getElementById('ebookList').innerHTML = ebookHtml;
  },

  // Web Apps
  async uploadApp() {
    const formData = new FormData();
    formData.append('name', document.getElementById('appName').value);
    formData.append('description', document.getElementById('appDescription').value);
    formData.append('app', document.getElementById('appFile').files[0]);
    
    if (!document.getElementById('appName').value) {
      alert('Please enter an app name');
      return;
    }
    
    try {
      const res = await fetch('/api/play/apps/upload', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + this.token },
        body: formData
      });
      if (res.ok) {
        alert('Web app uploaded successfully!');
        this.loadApps();
        document.getElementById('appName').value = '';
        document.getElementById('appDescription').value = '';
        document.getElementById('appFile').value = '';
      } else {
        alert('Upload failed');
      }
    } catch(e) {
      alert('Upload failed: ' + e.message);
    }
  },

  async loadApps() {
    try {
      const apps = await this.apiCall('/api/play/apps');
      this.renderAppsList(apps);
    } catch(e) {
      console.error(e);
    }
  },

  async deleteApp(id) {
    if (!confirm('Are you sure you want to delete this web app?')) return;
    try {
      await fetch('/api/play/apps/' + id, {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer ' + this.token }
      });
      alert('Web app deleted successfully!');
      this.loadApps();
    } catch(e) {
      alert('Delete failed: ' + e.message);
    }
  },

  async updateApp(id) {
    const newName = prompt('Enter new name:');
    const newDescription = prompt('Enter new description:');
    if (!newName) return;
    try {
      await fetch('/api/play/apps/' + id, {
        method: 'PUT',
        headers: { 
          'Authorization': 'Bearer ' + this.token,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name: newName, description: newDescription })
      });
      alert('Web app updated successfully!');
      this.loadApps();
    } catch(e) {
      alert('Update failed: ' + e.message);
    }
  },

  async sortApps(sortBy, order) {
    try {
      const apps = await this.apiCall('/api/play/apps/sort/' + sortBy + '/' + order);
      this.renderAppsList(apps);
    } catch(e) {
      console.error(e);
    }
  },

  renderAppsList(apps) {
    let appsHtml = '';
    for (let i = 0; i < apps.length; i++) {
      const app = apps[i];
      appsHtml += '<div class="dashboard-card">';
      appsHtml += '<div style="display: flex; justify-content: space-between; align-items: start;">';
      appsHtml += '<div style="flex: 1;">';
      appsHtml += '🚀 <strong>' + this.escapeHtml(app.name) + '</strong>';
      if (!app.exists) appsHtml += '<span style="color: #f00; margin-left: 10px;">[FILE MISSING]</span>';
      appsHtml += '<div style="font-size: 14px; margin-top: 5px;">' + this.escapeHtml(app.description || 'No description') + '</div>';
      appsHtml += '<div style="font-size: 12px; opacity: 0.7; margin-top: 5px;">' + app.filename + ' | ' + (app.size ? (app.size / 1024).toFixed(2) + ' KB' : '') + '</div>';
      appsHtml += '<div style="margin-top: 10px;">';
      // Direct static file link - this works without API redirect
      appsHtml += '<a href="' + app.file_path + '" target="_blank" class="btn-neon" style="display: inline-block; padding: 5px 12px; font-size: 12px; margin-right: 10px; text-decoration: none;">▶ RUN APP</a>';
      appsHtml += '<button class="btn-neon btn-small" onclick="window.app.updateApp(' + app.id + ')" style="background: rgba(0,255,255,0.1);">EDIT</button>';
      appsHtml += '</div></div>';
      appsHtml += '<button class="btn-neon btn-small" onclick="window.app.deleteApp(' + app.id + ')" style="margin-left: 15px; background: rgba(255,0,0,0.2); border-color: #f00;">DELETE</button>';
      appsHtml += '</div></div>';
    }
    
    if (apps.length === 0) {
      appsHtml = '<div class="glass" style="padding: 15px;">🚀 No web apps yet. Upload your HTML apps!</div>';
    }
    document.getElementById('appsList').innerHTML = appsHtml;
  },

  async loadMusicAndEbooks() {
    try {
      const music = await this.apiCall('/api/play/music');
      const ebooks = await this.apiCall('/api/play/ebooks');
      this.renderMusicList(music);
      this.renderEbookList(ebooks);
    } catch(e) {
      console.error(e);
    }
  },

  async syncLibrary() {
    try {
      const res = await fetch('/api/play/sync', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + this.token }
      });
      if (res.ok) {
        alert('Library synced successfully!');
        this.loadMusicAndEbooks();
        this.loadApps();
      } else {
        alert('Sync failed');
      }
    } catch(e) {
      alert('Sync error: ' + e.message);
    }
  },

  // Helper to prevent XSS
  escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
      if (m === '&') return '&amp;';
      if (m === '<') return '&lt;';
      if (m === '>') return '&gt;';
      return m;
    });
  },

  // Initialize
  init: function() {
    console.log('App initializing...');
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken && savedUser) {
      this.token = savedToken;
      this.currentUser = JSON.parse(savedUser);
      this.showDashboard();
      this.loadDashboardData();
    }
  }
};

// Make app available globally
window.app = App;

// Initialize when page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function() {
    App.init();
  });
} else {
  App.init();
}
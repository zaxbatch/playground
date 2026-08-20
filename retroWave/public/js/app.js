(function() {
  'use strict';

  console.log('🚀 RetroWave frontend starting...');

  // ---------- API helpers ----------
  const API = {
    async get(url) {
      console.log('GET', url);
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem('rw_username');
          throw new Error('Unauthorized');
        }
        throw new Error(await res.text());
      }
      return res.json();
    },
    async post(url, data) {
      console.log('POST', url, data);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem('rw_username');
          throw new Error('Unauthorized');
        }
        throw new Error(await res.text());
      }
      return res.json();
    },
    async put(url, data) {
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data || {}),
        credentials: 'include'
      });
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem('rw_username');
          throw new Error('Unauthorized');
        }
        throw new Error(await res.text());
      }
      return res.json();
    },
    async delete(url) {
      const res = await fetch(url, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem('rw_username');
          throw new Error('Unauthorized');
        }
        throw new Error(await res.text());
      }
      return res.json();
    },
    async upload(url, formData) {
      console.log('UPLOAD', url);
      const res = await fetch(url, {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem('rw_username');
          throw new Error('Unauthorized');
        }
        throw new Error(await res.text());
      }
      return res.json();
    }
  };

  function formatTime(sec) {
    if (!sec || isNaN(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  // ---------- STATE ----------
  const state = {
    currentUser: null,
    currentSong: null,
    currentPlaylistId: null,
    playerIndex: -1,
    isPlaying: false,
    shuffle: false,
    repeat: false,
    audio: null,
    songs: [],
    playlists: [],
    users: [],
    messages: [],
  };

  // ---------- DOM refs ----------
  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);

  const loginScreen = $('#login-screen');
  const mainApp = $('#main-app');
  const loginForm = $('#login-form');
  const loginError = $('#login-error');
  const loginSuccess = $('#login-success');
  const loginUser = $('#login-user');
  const loginPass = $('#login-pass');
  const displayUsername = $('#display-username');
  const btnLogout = $('#btn-logout');
  const linkRegister = $('#link-register');
  const linkForgot = $('#link-forgot');

  const tabs = $$('.tab');
  const pages = {
    dashboard: $('#page-dashboard'),
    library: $('#page-library'),
    upload: $('#page-upload'),
    playlists: $('#page-playlists'),
    messages: $('#page-messages'),
    users: $('#page-users'),
  };

  const statSongs = $('#stat-songs');
  const statPlaylists = $('#stat-playlists');
  const statAlbums = $('#stat-albums');
  const statArtists = $('#stat-artists');
  const statUsers = $('#stat-users');
  const recentPlaylists = $('#recent-playlists');
  const allPlaylistsGrid = $('#all-playlists-grid');
  const plEmpty = $('#pl-empty');
  const plCount = $('#pl-count');

  const libraryTbody = $('#library-tbody');
  const libEmpty = $('#lib-empty');
  const libCount = $('#lib-count');

  const singleFileInput = $('#single-file-input');
  const albumFileInput = $('#album-file-input');
  const singleProgress = $('#single-progress');
  const albumProgress = $('#album-progress');
  const singleStatus = $('#single-status');
  const albumStatus = $('#album-status');
  const dropSingle = $('#drop-single');
  const dropAlbum = $('#drop-album');

  const btnRandomPlaylist = $('#btn-random-playlist');
  const randMode = $('#rand-mode');
  const randParam = $('#rand-param');
  const randParamField = $('#rand-param-field');
  const randomResult = $('#random-result');

  const nowTrack = $('#now-track');
  const nowArtist = $('#now-artist');
  const playerPlay = $('#player-play');
  const playerPrev = $('#player-prev');
  const playerNext = $('#player-next');
  const playerShuffle = $('#player-shuffle');
  const playerRepeat = $('#player-repeat');
  const playerFill = $('#player-fill');
  const playerCurrent = $('#player-current');
  const playerDuration = $('#player-duration');
  const playerProgress = $('#player-progress');
  const vuBars = $$('#vu-meter .bar');

  const modalOverlay = $('#modal-overlay');
  const modalClose = $('#modal-close');
  const modalPlTitle = $('#modal-pl-title');
  const modalBody = $('#modal-body');

  const msgList = $('#msg-list');
  const msgEmpty = $('#msg-empty');
  const msgTo = $('#msg-to');
  const msgSubject = $('#msg-subject');
  const msgContent = $('#msg-content');
  const btnSendMsg = $('#btn-send-msg');
  const msgSendStatus = $('#msg-send-status');
  const msgBadge = $('#msg-badge');
  const inboxCount = $('#inbox-count');

  const userGrid = $('#user-grid');
  const userEmpty = $('#user-empty');
  const userCount = $('#user-count');
  const userSearch = $('#user-search');

  const globalSearchInput = $('#global-search');
  const searchResults = $('#search-results');
  const notifBtn = $('#notif-btn');

  // ---------- Data fetching ----------
  async function fetchSongs() {
    const data = await API.get('/api/songs');
    state.songs = data;
    return data;
  }
  async function fetchPlaylists() {
    const data = await API.get('/api/playlists');
    state.playlists = data;
    return data;
  }
  async function fetchUsers() {
    const data = await API.get('/api/users');
    state.users = data;
    return data;
  }
  async function fetchMessages() {
    const data = await API.get('/api/messages');
    state.messages = data;
    return data;
  }

  // ---------- RENDER ----------
  function renderStats() {
    const songs = state.songs;
    const playlists = state.playlists;
    const albums = new Set(songs.map(s => s.album)).size;
    const artists = new Set(songs.map(s => s.artist)).size;
    statSongs.textContent = songs.length;
    statPlaylists.textContent = playlists.length;
    statAlbums.textContent = albums;
    statArtists.textContent = artists;
    statUsers.textContent = state.users.length;
    plCount.textContent = playlists.length;
    libCount.textContent = songs.length;
    userCount.textContent = state.users.length;
    const unread = state.messages.filter(m => m.to === state.currentUser?.id && !m.read).length;
    if (unread > 0) { msgBadge.style.display = 'inline';
      msgBadge.textContent = unread; } else { msgBadge.style.display = 'none'; }
    inboxCount.textContent = unread;
  }

  function renderPlaylists() {
    const pls = state.playlists;
    const recent = pls.slice(0, 6);
    recentPlaylists.innerHTML = recent.map(pl =>
      `<div class="playlist-card" data-plid="${pl.id}">
        <div class="name"><i class="fas fa-list"></i> ${pl.name}</div>
        <div class="meta"><span>${pl.songIds.length}</span> tracks · ${pl.shared ? '🔗 shared' : ''}</div>
      </div>`
    ).join('') || `<div class="empty-state"><p>No playlists yet</p></div>`;

    allPlaylistsGrid.innerHTML = pls.map(pl => {
      const isOwner = pl.createdBy === state.currentUser?.id;
      return `<div class="playlist-card" data-plid="${pl.id}">
        <div class="name"><i class="fas fa-list"></i> ${pl.name}</div>
        <div class="meta"><span>${pl.songIds.length}</span> tracks · ${pl.shared ? '🌐 shared' : 'private'} 
          ${isOwner ? `<button class="btn btn-danger btn-xs" style="float:right;" data-pl-del="${pl.id}"><i class="fas fa-trash"></i></button>` : ''}
          ${!isOwner && pl.shared ? `<span style="font-size:0.55rem;color:var(--neon-cyan);">shared</span>` : ''}
        </div>
      </div>`;
    }).join('') || '';
    plEmpty.style.display = pls.length === 0 ? 'block' : 'none';

    document.querySelectorAll('.playlist-card[data-plid]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-pl-del]')) return;
        openPlaylistModal(el.dataset.plid);
      });
    });
    document.querySelectorAll('[data-pl-del]').forEach(el => {
      el.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = el.dataset.plDel;
        if (confirm('Delete this playlist?')) {
          await API.delete(`/api/playlists/${id}`);
          await refreshAll();
        }
      });
    });
  }

  function renderLibrary() {
    const songs = state.songs;
    const user = state.currentUser;
    if (songs.length === 0) {
      libraryTbody.innerHTML = '';
      libEmpty.style.display = 'block';
      return;
    }
    libEmpty.style.display = 'none';
    libraryTbody.innerHTML = songs.map((s, i) => {
      const isOwner = s.uploadedBy === user.id;
      const uploader = state.users.find(u => u.id === s.uploadedBy);
      return `<tr>
        <td>${i+1}</td>
        <td class="song-title">${s.title}</td>
        <td class="song-artist">${s.artist}</td>
        <td style="color:rgba(255,255,255,0.25);">${s.album}</td>
        <td><span class="uploader-tag">${uploader ? uploader.username : 'unknown'}</span></td>
        <td style="text-align:right;">
          <div class="song-actions">
            <button title="Play" data-play="${s.id}"><i class="fas fa-play"></i></button>
            <button title="Add to playlist" data-addpl="${s.id}"><i class="fas fa-plus-circle"></i></button>
            ${isOwner ? `<button class="del" title="Delete" data-del="${s.id}"><i class="fas fa-trash"></i></button>` : ''}
            <button title="Share" data-share-song="${s.id}"><i class="fas fa-share"></i></button>
          </div>
        </td>
      </tr>`;
    }).join('');

    libraryTbody.querySelectorAll('[data-play]').forEach(el => {
      el.addEventListener('click', () => playSong(el.dataset.play));
    });
    libraryTbody.querySelectorAll('[data-del]').forEach(el => {
      el.addEventListener('click', async () => {
        if (confirm('Delete this song?')) {
          await API.delete(`/api/songs/${el.dataset.del}`);
          await refreshAll();
        }
      });
    });
    libraryTbody.querySelectorAll('[data-addpl]').forEach(el => {
      el.addEventListener('click', () => {
        showAddToPlaylistModal(el.dataset.addpl);
      });
    });
    libraryTbody.querySelectorAll('[data-share-song]').forEach(el => {
      el.addEventListener('click', () => {
        const songId = el.dataset.shareSong;
        const song = state.songs.find(s => s.id === songId);
        if (!song) return;
        const username = prompt('Share "' + song.title + '" with which user? (enter username)');
        if (username && username.trim()) {
          (async () => {
            try {
              const pl = await API.post('/api/playlists', { name: '🔗 Shared: ' + song.title });
              await API.post(`/api/playlists/${pl.playlist.id}/songs`, { songId });
              await API.post(`/api/playlists/${pl.playlist.id}/share`, { username: username.trim() });
              await refreshAll();
              alert('Shared with ' + username.trim());
            } catch (e) {
              alert('Error: ' + e.message);
            }
          })();
        }
      });
    });
  }

  function renderUsers() {
    const users = state.users;
    const q = userSearch.value.toLowerCase().trim();
    const filtered = q ? users.filter(u => u.username.toLowerCase().includes(q)) : users;
    const current = state.currentUser;
    userGrid.innerHTML = filtered.filter(u => u.id !== current.id).map(u =>
      `<div class="user-card">
        <div class="avatar"><i class="fas fa-user-astronaut"></i></div>
        <div class="uname">${u.username}</div>
        <div class="joined">joined ${new Date(u.createdAt).toLocaleDateString()}</div>
        <div class="actions">
          <button class="btn btn-secondary btn-xs" data-msg-user="${u.username}"><i class="fas fa-envelope"></i> msg</button>
          <button class="btn btn-outline btn-xs" data-view-user="${u.id}"><i class="fas fa-eye"></i> view</button>
        </div>
      </div>`
    ).join('') || '<div class="empty-state"><p>No users found</p></div>';
    userEmpty.style.display = filtered.length === 0 ? 'block' : 'none';

    document.querySelectorAll('[data-msg-user]').forEach(el => {
      el.addEventListener('click', () => {
        msgTo.value = el.dataset.msgUser;
        document.querySelector('.tab[data-page="messages"]').click();
        msgContent.focus();
      });
    });
    document.querySelectorAll('[data-view-user]').forEach(el => {
      el.addEventListener('click', async () => {
        const u = await API.get(`/api/users/${el.dataset.viewUser}`);
        alert('👤 ' + u.username + '\n📧 ' + (u.email || 'no email') + '\n📅 joined ' + new Date(u.createdAt)
          .toLocaleDateString());
      });
    });
  }

  function renderMessages() {
    const user = state.currentUser;
    const msgs = state.messages;
    if (msgs.length === 0) {
      msgList.innerHTML = '';
      msgEmpty.style.display = 'block';
      return;
    }
    msgEmpty.style.display = 'none';
    msgList.innerHTML = msgs.map(m => {
      const from = state.users.find(u => u.id === m.from);
      const isFromMe = m.from === user.id;
      const isUnread = m.to === user.id && !m.read;
      return `<div class="msg-item ${isUnread ? 'unread' : ''}" data-msgid="${m.id}">
        <div class="msg-header">
          <span class="from">${isFromMe ? '➤ You' : (from ? from.username : 'unknown')}</span>
          <span>${new Date(m.timestamp).toLocaleString()}</span>
        </div>
        <div class="msg-body">
          <strong style="color:rgba(255,255,255,0.3);font-size:0.8rem;">${m.subject}</strong>
          <div style="margin-top:0.2rem;">${m.content}</div>
          <div style="margin-top:0.3rem;display:flex;gap:0.4rem;">
            ${m.to === user.id && !m.read ? `<button class="btn btn-secondary btn-xs" data-mark-read="${m.id}"><i class="fas fa-check"></i> mark read</button>` : ''}
            <button class="btn btn-danger btn-xs" data-del-msg="${m.id}"><i class="fas fa-trash"></i> delete</button>
            ${m.from === user.id ? `<span style="font-size:0.55rem;color:rgba(255,255,255,0.08);">sent</span>` : ''}
          </div>
        </div>
      </div>`;
    }).join('');

    document.querySelectorAll('[data-mark-read]').forEach(el => {
      el.addEventListener('click', async () => {
        await API.put(`/api/messages/${el.dataset.markRead}/read`);
        await refreshAll();
      });
    });
    document.querySelectorAll('[data-del-msg]').forEach(el => {
      el.addEventListener('click', async () => {
        if (confirm('Delete this message?')) {
          await API.delete(`/api/messages/${el.dataset.delMsg}`);
          await refreshAll();
        }
      });
    });
  }

  async function refreshAll() {
    console.log('🔄 Refreshing data...');
    await Promise.all([fetchSongs(), fetchPlaylists(), fetchUsers(), fetchMessages()]);
    renderAll();
  }

  function renderAll() {
    renderStats();
    renderPlaylists();
    renderLibrary();
    renderUsers();
    renderMessages();
    if (state.currentSong) {
      nowTrack.textContent = state.currentSong.title;
      nowArtist.textContent = state.currentSong.artist;
    }
    playerShuffle.style.color = state.shuffle ? 'var(--neon-cyan)' : 'rgba(255,255,255,0.2)';
    playerRepeat.style.color = state.repeat ? 'var(--neon-cyan)' : 'rgba(255,255,255,0.2)';
  }

  // ---------- MODALS ----------
  async function openPlaylistModal(plId) {
    const data = await API.get(`/api/playlists/${plId}`);
    const pl = data;
    const songs = pl.songs || [];
    const user = state.currentUser;
    const isOwner = pl.createdBy === user.id;

    modalPlTitle.textContent = '🎵 ' + pl.name;
    modalBody.innerHTML = `
      <div style="margin-bottom:0.8rem;display:flex;gap:0.6rem;flex-wrap:wrap;align-items:center;">
        <span style="font-size:0.75rem;color:rgba(255,255,255,0.2);">${songs.length} tracks</span>
        ${isOwner ? `<button class="btn btn-secondary btn-sm" id="pl-share-toggle"><i class="fas fa-share"></i> ${pl.shared ? 'Unshare' : 'Share'}</button>` : ''}
        ${pl.shared ? `<span style="font-size:0.65rem;color:var(--neon-cyan);"><i class="fas fa-globe"></i> shared</span>` : ''}
        ${isOwner ? `<button class="btn btn-secondary btn-sm" id="pl-share-with"><i class="fas fa-user-plus"></i> Share with user</button>` : ''}
        ${songs.length ? `<button class="btn btn-primary btn-sm" id="pl-play-all"><i class="fas fa-play"></i> Play All</button>` : ''}
      </div>
      ${isOwner && pl.sharedWith && pl.sharedWith.length ? `<div class="shared-with">${pl.sharedWith.map(id => {
        const u = state.users.find(u => u.id === id);
        return u ? `<span class="pill">${u.username} <i data-unshare="${plId}|${id}" class="fas fa-xmark"></i></span>` : '';
      }).join('')}</div>` : ''}
      ${songs.map(s => `
        <div class="pl-song">
          <div><div class="name">${s.title}</div><div class="artist">${s.artist}</div></div>
          <div>
            <button class="remove-btn" data-pl-play="${s.id}" title="Play" style="color:rgba(0,240,255,0.2);"><i class="fas fa-play"></i></button>
            ${isOwner ? `<button class="remove-btn" data-pl-remove="${plId}|${s.id}" title="Remove"><i class="fas fa-xmark"></i></button>` : ''}
          </div>
        </div>
      `).join('') || '<div style="color:rgba(255,255,255,0.1);padding:1rem;">Empty playlist</div>'}
      ${isOwner ? `
        <div class="add-song-row">
          <select id="modal-add-song-select">
            ${state.songs.filter(s => !pl.songIds.includes(s.id)).map(s => `<option value="${s.id}">${s.title} - ${s.artist}</option>`).join('')}
            ${state.songs.length === pl.songIds.length ? '<option disabled>All songs added</option>' : ''}
          </select>
          <button class="btn btn-secondary btn-sm" id="modal-add-song-btn"><i class="fas fa-plus"></i> Add</button>
        </div>
      ` : ''}
    `;
    modalOverlay.classList.add('active');

    document.getElementById('pl-play-all')?.addEventListener('click', () => {
      if (songs.length) { playSong(songs[0].id, plId);
        modalOverlay.classList.remove('active'); }
    });
    document.querySelectorAll('[data-pl-play]').forEach(el => {
      el.addEventListener('click', () => { playSong(el.dataset.plPlay, plId);
        modalOverlay.classList.remove('active'); });
    });
    document.querySelectorAll('[data-pl-remove]').forEach(el => {
      el.addEventListener('click', async () => {
        const [pid, sid] = el.dataset.plRemove.split('|');
        await API.delete(`/api/playlists/${pid}/songs/${sid}`);
        await refreshAll();
        openPlaylistModal(pid);
      });
    });
    document.querySelectorAll('[data-unshare]').forEach(el => {
      el.addEventListener('click', async () => {
        const [pid, uid] = el.dataset.unshare.split('|');
        await API.delete(`/api/playlists/${pid}/share/${uid}`);
        await refreshAll();
        openPlaylistModal(pid);
      });
    });
    document.getElementById('pl-share-toggle')?.addEventListener('click', async () => {
      if (pl.shared) {
        for (const uid of pl.sharedWith) {
          await API.delete(`/api/playlists/${plId}/share/${uid}`);
        }
        await refreshAll();
        openPlaylistModal(plId);
      } else {
        alert('To share, use the "Share with user" button.');
      }
    });
    document.getElementById('pl-share-with')?.addEventListener('click', async () => {
      const uname = prompt('Enter username to share with:');
      if (uname && uname.trim()) {
        try {
          await API.post(`/api/playlists/${plId}/share`, { username: uname.trim() });
          await refreshAll();
          openPlaylistModal(plId);
        } catch (e) {
          alert('Could not share. User may not exist.');
        }
      }
    });
    document.getElementById('modal-add-song-btn')?.addEventListener('click', async () => {
      const sel = document.getElementById('modal-add-song-select');
      const sid = sel.value;
      if (sid && !pl.songIds.includes(sid)) {
        await API.post(`/api/playlists/${plId}/songs`, { songId: sid });
        await refreshAll();
        openPlaylistModal(plId);
      }
    });
  }

  async function showAddToPlaylistModal(songId) {
    const pls = state.playlists;
    if (pls.length === 0) {
      alert('No playlists. Create one first!');
      return;
    }
    modalPlTitle.textContent = 'Add to Playlist';
    modalBody.innerHTML = `
      <p style="font-size:0.85rem;color:rgba(255,255,255,0.3);margin-bottom:0.8rem;">Add "${state.songs.find(s=>s.id===songId)?.title || 'song'}" to:</p>
      <select id="modal-pl-select" style="width:100%;padding:0.6rem 1rem;background:rgba(0,0,0,0.4);border:1px solid rgba(0,240,255,0.06);border-radius:10px;color:#fff;font-family:var(--font-body);">
        ${pls.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
      </select>
      <button class="btn btn-primary btn-sm" id="modal-pl-add-btn" style="margin-top:0.8rem;width:100%;">Add</button>
    `;
    modalOverlay.classList.add('active');
    document.getElementById('modal-pl-add-btn').addEventListener('click', async () => {
      const plId = document.getElementById('modal-pl-select').value;
      try {
        await API.post(`/api/playlists/${plId}/songs`, { songId });
        modalOverlay.classList.remove('active');
        await refreshAll();
      } catch (e) {
        alert('Song already in playlist');
      }
    });
  }

  // ---------- PLAYER ----------
  function playSong(songId, playlistId) {
    const song = state.songs.find(s => s.id === songId);
    if (!song) return;
    state.currentSong = song;
    state.currentPlaylistId = playlistId || null;
    nowTrack.textContent = song.title;
    nowArtist.textContent = song.artist;

    let ids = [];
    if (playlistId) {
      const pl = state.playlists.find(p => p.id === playlistId);
      if (pl) ids = pl.songIds;
    }
    if (!ids.length) ids = state.songs.map(s => s.id);
    state.playerIndex = ids.indexOf(songId);

    if (state.audio) {
      state.audio.pause();
      state.audio = null;
    }
    const audio = new Audio(`api/songs/${songId}/stream`);
    audio.addEventListener('timeupdate', () => {
      const pct = audio.currentTime / audio.duration;
      playerFill.style.width = (pct * 100) + '%';
      playerCurrent.textContent = formatTime(audio.currentTime);
      updateVU();
    });
    audio.addEventListener('ended', () => {
      state.isPlaying = false;
      playerPlay.innerHTML = '<i class="fas fa-play"></i>';
      onPlayerEnded();
    });
    audio.addEventListener('loadedmetadata', () => {
      playerDuration.textContent = formatTime(audio.duration);
    });
    audio.play();
    state.audio = audio;
    state.isPlaying = true;
    playerPlay.innerHTML = '<i class="fas fa-pause"></i>';
    renderAll();
  }

  function togglePlay() {
    if (!state.currentSong) {
      const songs = state.songs;
      if (songs.length) playSong(songs[0].id);
      return;
    }
    if (state.isPlaying) {
      state.audio.pause();
      state.isPlaying = false;
      playerPlay.innerHTML = '<i class="fas fa-play"></i>';
    } else {
      state.audio.play();
      state.isPlaying = true;
      playerPlay.innerHTML = '<i class="fas fa-pause"></i>';
    }
  }

  function onPlayerEnded() {
    if (state.repeat && state.currentSong) {
      playSong(state.currentSong.id, state.currentPlaylistId);
    } else {
      nextTrack();
    }
  }

  function nextTrack() {
    if (!state.currentSong) return;
    let ids = [];
    if (state.currentPlaylistId) {
      const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
      if (pl) ids = pl.songIds;
    }
    if (!ids.length) ids = state.songs.map(s => s.id);
    if (ids.length === 0) return;
    let idx = ids.indexOf(state.currentSong.id);
    if (idx === -1) idx = 0;
    if (state.shuffle) {
      const available = ids.filter(id => id !== state.currentSong.id);
      if (available.length === 0) return;
      const nextId = available[Math.floor(Math.random() * available.length)];
      playSong(nextId, state.currentPlaylistId);
      return;
    }
    const nextIdx = (idx + 1) % ids.length;
    if (nextIdx === idx) return;
    playSong(ids[nextIdx], state.currentPlaylistId);
  }

  function prevTrack() {
    if (!state.currentSong) return;
    let ids = [];
    if (state.currentPlaylistId) {
      const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
      if (pl) ids = pl.songIds;
    }
    if (!ids.length) ids = state.songs.map(s => s.id);
    if (ids.length === 0) return;
    let idx = ids.indexOf(state.currentSong.id);
    if (idx === -1) idx = 0;
    const prevIdx = (idx - 1 + ids.length) % ids.length;
    if (prevIdx === idx) return;
    playSong(ids[prevIdx], state.currentPlaylistId);
  }

  function updateVU() {
    const count = vuBars.length;
    vuBars.forEach((bar, i) => {
      const level = Math.random();
      const height = 3 + level * 18;
      bar.style.height = height + 'px';
      bar.classList.toggle('active', level > 0.25);
      bar.classList.toggle('hot', level > 0.7);
    });
  }

  // ---------- UPLOAD ----------
  async function uploadFile(file, type) {
    const statusEl = type === 'single' ? singleStatus : albumStatus;
    const progressEl = type === 'single' ? singleProgress : albumProgress;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);
    const name = file.name.replace(/\.[^.]+$/, '');
    let title = name,
      artist = 'Unknown Artist';
    if (name.includes(' - ')) {
      const parts = name.split(' - ');
      if (parts.length === 2) { artist = parts[0].trim();
        title = parts[1].trim(); }
    }
    formData.append('title', title);
    formData.append('artist', artist);
    formData.append('album', type === 'album' ? 'Album ' + new Date().toISOString().slice(0, 10) : 'Unknown Album');
    statusEl.textContent = 'Uploading...';
    progressEl.style.width = '30%';
    try {
      const result = await API.upload('/api/songs', formData);
      progressEl.style.width = '100%';
      statusEl.textContent = '✅ Uploaded: ' + result.song.title;
      await refreshAll();
      setTimeout(() => { statusEl.textContent = '';
        progressEl.style.width = '0%'; }, 3000);
    } catch (e) {
      statusEl.textContent = '❌ Error: ' + e.message;
      progressEl.style.width = '0%';
    }
  }

  async function uploadAlbum(files) {
    const statusEl = albumStatus;
    const progressEl = albumProgress;
    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file);
    }
    const albumName = 'Album ' + new Date().toISOString().slice(0, 10);
    formData.append('album', albumName);
    statusEl.textContent = `Uploading ${files.length} tracks...`;
    progressEl.style.width = '20%';
    try {
      const result = await API.upload('/api/songs/album', formData);
      progressEl.style.width = '100%';
      statusEl.textContent = `✅ Album uploaded (${result.songs.length} tracks) – playlist created!`;
      await refreshAll();
      setTimeout(() => { statusEl.textContent = '';
        progressEl.style.width = '0%'; }, 4000);
    } catch (e) {
      statusEl.textContent = '❌ Error: ' + e.message;
      progressEl.style.width = '0%';
    }
  }

  // ---------- SEARCH ----------
  async function doGlobalSearch(query) {
    if (!query.trim()) { searchResults.classList.remove('active'); return; }
    try {
      const data = await API.get(`/api/search?q=${encodeURIComponent(query)}`);
      const results = [];
      data.users.forEach(u => results.push({ type: 'user', id: u.id, label: u.username, icon: 'fa-user' }));
      data.songs.forEach(s => results.push({ type: 'song', id: s.id, label: s.title + ' · ' + s.artist,
        icon: 'fa-music' }));
      data.playlists.forEach(p => results.push({ type: 'playlist', id: p.id, label: p.name, icon: 'fa-list' }));
      if (results.length === 0) {
        searchResults.innerHTML = '<div class="result-item" style="color:rgba(255,255,255,0.2);">No results</div>';
        searchResults.classList.add('active');
        return;
      }
      searchResults.innerHTML = results.map(r =>
        `<div class="result-item" data-type="${r.type}" data-id="${r.id}">
          <i class="fas ${r.icon}"></i>
          <span>${r.label}</span>
          <span class="tag">${r.type}</span>
        </div>`
      ).join('');
      searchResults.classList.add('active');
      searchResults.querySelectorAll('.result-item').forEach(el => {
        el.addEventListener('click', () => {
          const type = el.dataset.type;
          const id = el.dataset.id;
          searchResults.classList.remove('active');
          globalSearchInput.value = '';
          if (type === 'song') { playSong(id); } else if (type === 'playlist') { openPlaylistModal(id); } else if (
            type === 'user') {
            const u = state.users.find(u => u.id === id);
            if (u) { msgTo.value = u.username;
              document.querySelector('.tab[data-page="messages"]').click(); }
          }
        });
      });
    } catch (e) { /* ignore */ }
  }

  // ---------- INIT ----------
  async function initApp() {
    console.log('🔐 Checking session via /api/me...');
    try {
      const user = await API.get('/api/me');
      // Logged in
      state.currentUser = user;
      localStorage.setItem('rw_username', user.username);
      console.log('✅ Logged in as', user.username);
      loginScreen.classList.remove('active');
      mainApp.classList.add('active');
      if (displayUsername) {
        displayUsername.textContent = user.username;
      } else {
        console.warn('displayUsername element not found');
      }
      await refreshAll();
      bindEvents();
    } catch (e) {
      console.log('❌ Not logged in, showing login');
      showLogin();
    }
  }

  function showLogin() {
    loginScreen.classList.add('active');
    mainApp.classList.remove('active');
    bindLoginEvents();
  }

  let _bound = false;

  function bindEvents() {
    if (_bound) return;
    _bound = true;
    console.log('🔗 Binding events...');

    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const page = tab.dataset.page;
        Object.keys(pages).forEach(key => {
          pages[key].classList.toggle('active', key === page);
        });
        if (page === 'messages') renderMessages();
        if (page === 'users') renderUsers();
        if (page === 'library') renderLibrary();
      });
    });

    btnLogout.addEventListener('click', async () => {
      await API.post('/api/auth/logout', {});
      localStorage.removeItem('rw_username');
      state.currentUser = null;
      if (state.audio) { state.audio.pause();
        state.audio = null; }
      state.isPlaying = false;
      playerPlay.innerHTML = '<i class="fas fa-play"></i>';
      mainApp.classList.remove('active');
      loginScreen.classList.add('active');
      loginError.classList.remove('show');
      loginSuccess.classList.remove('show');
      _bound = false;
      bindLoginEvents();
    });

    notifBtn.addEventListener('click', () => {
      document.querySelector('.tab[data-page="messages"]').click();
    });

    document.getElementById('btn-single-upload').addEventListener('click', () => singleFileInput.click());
    singleFileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) uploadFile(file, 'single');
      singleFileInput.value = '';
    });
    document.getElementById('btn-album-upload').addEventListener('click', () => albumFileInput.click());
    albumFileInput.addEventListener('change', (e) => {
      const files = e.target.files;
      if (files.length) uploadAlbum(files);
      albumFileInput.value = '';
    });

    dropSingle.addEventListener('dragover', (e) => { e.preventDefault();
      dropSingle.classList.add('dragover'); });
    dropSingle.addEventListener('dragleave', () => dropSingle.classList.remove('dragover'));
    dropSingle.addEventListener('drop', (e) => {
      e.preventDefault();
      dropSingle.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) uploadFile(file, 'single');
    });
    dropAlbum.addEventListener('dragover', (e) => { e.preventDefault();
      dropAlbum.classList.add('dragover'); });
    dropAlbum.addEventListener('dragleave', () => dropAlbum.classList.remove('dragover'));
    dropAlbum.addEventListener('drop', (e) => {
      e.preventDefault();
      dropAlbum.classList.remove('dragover');
      const files = e.dataTransfer.files;
      if (files.length) uploadAlbum(files);
    });

    document.getElementById('btn-rescan').addEventListener('click', refreshAll);
    document.getElementById('btn-refresh-lib').addEventListener('click', refreshAll);

    playerPlay.addEventListener('click', togglePlay);
    playerNext.addEventListener('click', nextTrack);
    playerPrev.addEventListener('click', prevTrack);
    playerShuffle.addEventListener('click', () => { state.shuffle = !state.shuffle;
      renderAll(); });
    playerRepeat.addEventListener('click', () => { state.repeat = !state.repeat;
      renderAll(); });

    playerProgress.addEventListener('click', (e) => {
      if (!state.audio || !state.isPlaying) return;
      const rect = playerProgress.getBoundingClientRect();
      const pct = (e.clientX - rect.left) / rect.width;
      state.audio.currentTime = pct * state.audio.duration;
    });

    randMode.addEventListener('change', () => {
      randParamField.style.display = randMode.value === 'totally' ? 'none' : 'block';
    });
    btnRandomPlaylist.addEventListener('click', async () => {
      const mode = randMode.value;
      const param = randParam.value.trim();
      if (mode !== 'totally' && !param) {
        randomResult.innerHTML = '<span style="color:var(--neon-pink);font-size:0.8rem;">Please enter a parameter.</span>';
        return;
      }
      try {
        const data = await API.post('/api/playlists/random', { mode, param });
        randomResult.innerHTML =
          `<span style="color:var(--neon-cyan);font-size:0.85rem;"><i class="fas fa-check"></i> Created "${data.playlist.name}" with ${data.playlist.songIds.length} tracks. <button class="btn btn-secondary btn-xs" onclick="window._openPl('${data.playlist.id}')">View</button></span>`;
        await refreshAll();
      } catch (e) {
        randomResult.innerHTML = '<span style="color:var(--neon-pink);">Error: ' + e.message + '</span>';
      }
    });
    window._openPl = (id) => { openPlaylistModal(id); };

    document.getElementById('btn-create-playlist').addEventListener('click', async () => {
      const name = prompt('Playlist name:');
      if (name) {
        await API.post('/api/playlists', { name });
        await refreshAll();
        document.querySelector('.tab[data-page="playlists"]').click();
      }
    });

    btnSendMsg.addEventListener('click', async () => {
      const to = msgTo.value.trim();
      const subject = msgSubject.value.trim();
      const content = msgContent.value.trim();
      if (!to) { msgSendStatus.textContent = '❌ Enter a recipient'; return; }
      if (!content) { msgSendStatus.textContent = '❌ Write a message'; return; }
      try {
        await API.post('/api/messages', { to, subject, content });
        msgSendStatus.textContent = '✅ Sent!';
        msgContent.value = '';
        msgSubject.value = '';
        await refreshAll();
        setTimeout(() => { msgSendStatus.textContent = ''; }, 3000);
      } catch (e) {
        msgSendStatus.textContent = '❌ ' + e.message;
      }
    });

    userSearch.addEventListener('input', renderUsers);

    globalSearchInput.addEventListener('input', (e) => {
      doGlobalSearch(e.target.value);
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#global-search-wrap')) {
        searchResults.classList.remove('active');
      }
    });

    modalClose.addEventListener('click', () => modalOverlay.classList.remove('active'));
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) modalOverlay.classList.remove('active');
    });

    msgContent.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.ctrlKey) btnSendMsg.click();
    });

    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');
    if (token) {
      const newPw = prompt('🔑 Reset password. Enter new password:');
      if (newPw) {
        (async () => {
          try {
            await API.post('/api/auth/reset-password', { token, newPassword: newPw });
            alert('✅ Password reset successful!');
            window.history.replaceState({}, document.title, window.location.pathname);
          } catch (e) {
            alert('❌ ' + e.message);
          }
        })();
      }
    }

    refreshAll();
  }

  function bindLoginEvents() {
    if (loginForm._bound) return;
    loginForm._bound = true;
    console.log('🔑 Login events bound');

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      console.log('🔑 Login form submitted');
      const username = loginUser.value.trim();
      const password = loginPass.value.trim();
      try {
        const data = await API.post('/api/auth/login', { username, password });
        state.currentUser = data.user;
        localStorage.setItem('rw_username', data.user.username);
        loginSuccess.textContent = '✅ Welcome back!';
        loginSuccess.classList.add('show');
        setTimeout(async () => {
          loginScreen.classList.remove('active');
          mainApp.classList.add('active');
          if (displayUsername) {
            displayUsername.textContent = data.user.username;
          } else {
            console.warn('displayUsername element not found');
          }
          await refreshAll();
          bindEvents();
        }, 400);
      } catch (err) {
        loginError.textContent = err.message || 'Invalid credentials';
        loginError.classList.add('show');
        loginSuccess.classList.remove('show');
      }
    });

    linkRegister.addEventListener('click', async () => {
      const u = prompt('Choose a username:');
      if (!u) return;
      const p = prompt('Choose a password:');
      if (!p) return;
      const e = prompt('Email (optional):') || '';
      try {
        const data = await API.post('/api/auth/register', { username: u, password: p, email: e });
        state.currentUser = data.user;
        localStorage.setItem('rw_username', data.user.username);
        loginSuccess.textContent = '✅ Registered! Logging in...';
        loginSuccess.classList.add('show');
        setTimeout(async () => {
          loginScreen.classList.remove('active');
          mainApp.classList.add('active');
          if (displayUsername) {
            displayUsername.textContent = data.user.username;
          } else {
            console.warn('displayUsername element not found');
          }
          await refreshAll();
          bindEvents();
        }, 500);
      } catch (err) {
        loginError.textContent = err.message;
        loginError.classList.add('show');
      }
    });

    linkForgot.addEventListener('click', async () => {
      const email = prompt('Enter your email address:');
      if (!email) return;
      try {
        const data = await API.post('/api/auth/reset-request', { email });
        alert('📨 A reset token has been generated.\nCheck the server console for the token.\nToken: ' + data.token);
        loginSuccess.textContent = '✅ Reset token sent to console';
        loginSuccess.classList.add('show');
      } catch (err) {
        loginError.textContent = err.message;
        loginError.classList.add('show');
      }
    });
  }

  // ---------- START ----------
  document.addEventListener('DOMContentLoaded', () => {
    initApp();
  });

})();
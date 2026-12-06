import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, collection, addDoc, doc, getDoc, getDocs, setDoc, updateDoc, onSnapshot, query, orderBy, serverTimestamp, limit, where } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

// Paste the Firebase web app config here. Never put service-account credentials in this file.
const firebaseConfig = {
  apiKey: 'AIzaSyAP66HJH1Zrd6tPhCBF5cblU5mU5_bFI00',
  authDomain: 'baidu-8cb9d.firebaseapp.com',
  projectId: 'baidu-8cb9d',
  storageBucket: 'baidu-8cb9d.firebasestorage.app',
  messagingSenderId: '100115068514',
  appId: '1:100115068514:web:37071db4148e2f7f8e833b',
  measurementId: 'G-GNQK4B1TMF'
};
const configured = !Object.values(firebaseConfig).some(v => v.startsWith('YOUR_'));
const app = configured ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;
const $ = id => document.getElementById(id);
let currentUser = null, isAdmin = false, stops = [], registering = false;
const toast = text => { $('toast').textContent = text; $('toast').classList.add('show'); setTimeout(() => $('toast').classList.remove('show'), 2600); };
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateText = value => value?.toDate ? value.toDate().toLocaleString('zh-CN') : '刚刚';
const stopAll = () => { stops.forEach(stop => stop?.()); stops = []; };

if (!configured) { $('authMessage').textContent = '请先在 app.js 填入 Firebase Web 配置，然后部署。'; $('authForm').querySelectorAll('button,input').forEach(x => x.disabled = true); }
$('postText').addEventListener('input', () => $('postCount').textContent = `${$('postText').value.length} / 500`);
$('groupText').addEventListener('input', () => $('groupCount').textContent = `${$('groupText').value.length} / 500`);
document.querySelector('.chat-tabs').addEventListener('click', e => {
  const view = e.target.dataset.view; if (!view) return;
  document.querySelectorAll('.chat-tabs .tab').forEach(tab => tab.classList.toggle('active', tab === e.target));
  document.querySelectorAll('.chat-view').forEach(panel => panel.classList.toggle('hidden', panel.id !== view));
});
$('authForm').addEventListener('submit', async e => {
  e.preventDefault(); if (!auth) return;
  try { await signInWithEmailAndPassword(auth, $('email').value.trim(), $('password').value); $('authMessage').textContent = ''; }
  catch (err) { $('authMessage').textContent = humanError(err); }
});
$('registerBtn').addEventListener('click', async () => {
  if (!auth) return;
  try {
    registering = true;
    const cred = await createUserWithEmailAndPassword(auth, $('email').value.trim(), $('password').value);
    await setDoc(doc(db, 'users', cred.user.uid), { email: cred.user.email, admin: false, banned: false, createdAt: serverTimestamp() });
    await setDoc(doc(db, 'userProfiles', cred.user.uid), { email: cred.user.email, uid: cred.user.uid });
    await signOut(auth);
    $('password').value = '';
    $('authMessage').textContent = '账号创建成功，请使用邮箱和密码登录。';
    registering = false;
  } catch (err) {
    $('authMessage').textContent = humanError(err);
  } finally {
    registering = false;
  }
});
$('postForm').addEventListener('submit', async e => {
  e.preventDefault(); const text = $('postText').value.trim(); if (!text) return;
  try { await addDoc(collection(db, 'posts'), { uid: currentUser.uid, author: currentUser.email, text, createdAt: serverTimestamp(), status: 'visible', channel: 'feed' }); $('postText').value = ''; $('postCount').textContent = '0 / 500'; }
  catch (err) { toast(humanError(err)); }
});
$('groupForm').addEventListener('submit', async e => {
  e.preventDefault(); const text = $('groupText').value.trim(); if (!text) return;
  try { await addDoc(collection(db, 'chats'), { kind: 'group', sender: currentUser.uid, recipient: '', members: [], author: currentUser.email, text, createdAt: serverTimestamp(), status: 'visible' }); $('groupText').value = ''; $('groupCount').textContent = '0 / 500'; }
  catch (err) { toast(humanError(err)); }
});
$('directForm').addEventListener('submit', async e => {
  e.preventDefault(); const recipientUid = $('directTo').value.trim(), text = $('directText').value.trim(); if (!text) return;
  try {
    if (!/^[A-Za-z0-9_-]{10,128}$/.test(recipientUid)) { toast('请输入有效的账号 UID'); return; }
    if (recipientUid === currentUser.uid) { toast('不能给自己发送私聊'); return; }
    const recipient = await getDoc(doc(db, 'userProfiles', recipientUid));
    if (!recipient.exists() || recipient.data().banned) { toast('找不到可用的收件账号'); return; }
    await addDoc(collection(db, 'chats'), { kind: 'direct', sender: currentUser.uid, recipient: recipientUid, members: [currentUser.uid, recipientUid], author: currentUser.email, text, createdAt: serverTimestamp(), status: 'visible' });
    $('directText').value = ''; toast('私聊已发送');
  } catch (err) { toast(humanError(err)); }
});
$('userArea').addEventListener('click', async e => { if (e.target.id === 'logoutBtn') await signOut(auth); });
$('adminLink').addEventListener('click', () => $('adminPanel').classList.toggle('hidden'));
$('feed').addEventListener('click', async e => {
  const id = e.target.dataset.id; if (!id || e.target.dataset.action !== 'report') return;
  const reason = prompt('举报原因：'); if (!reason?.trim()) return;
  try { await setDoc(doc(db, 'reports', `${currentUser.uid}_${id}`), { itemId: id, reporterUid: currentUser.uid, reason: reason.trim().slice(0, 300), createdAt: serverTimestamp(), state: 'open' }); toast('举报已提交'); }
  catch (err) { toast(humanError(err)); }
});
$('adminPanel').addEventListener('click', async e => {
  const id = e.target.dataset.id, action = e.target.dataset.action; if (!action || !id) return;
  try {
    if (action === 'moderate-post') await updateDoc(doc(db, 'posts', id), { status: e.target.dataset.status });
    if (action === 'moderate-chat') await updateDoc(doc(db, 'chats', id), { status: e.target.dataset.status });
    if (action === 'close-report') await updateDoc(doc(db, 'reports', id), { state: 'closed' });
    if (action === 'ban' || action === 'unban') { const uid = e.target.dataset.uid; if (uid !== currentUser.uid) await updateDoc(doc(db, 'users', uid), { banned: action === 'ban' }); }
    toast('已更新');
  } catch (err) { toast(humanError(err)); }
});
if (auth) onAuthStateChanged(auth, async user => {
  if (registering) return;
  stopAll(); currentUser = null; isAdmin = false;
  $('appPanel').classList.add('hidden'); $('adminPanel').classList.add('hidden'); $('adminLink').classList.add('hidden');
  $('authPanel').classList.remove('hidden');
  $('userArea').innerHTML = '';
  if (!user) return;
  try {
    const profileRef = doc(db, 'users', user.uid), profile = await getDoc(profileRef);
    if (!profile.exists()) await setDoc(profileRef, { email: user.email, admin: false, banned: false, createdAt: serverTimestamp() });
    const data = profile.exists() ? profile.data() : { admin: false, banned: false };
    if (data.banned) { await signOut(auth); $('authMessage').textContent = '此账号已被限制。'; return; }
    const publicProfile = await getDoc(doc(db, 'userProfiles', user.uid));
    if (!publicProfile.exists()) await setDoc(doc(db, 'userProfiles', user.uid), { email: user.email, uid: user.uid });
    currentUser = user; isAdmin = data.admin === true;
    $('authPanel').classList.add('hidden'); $('appPanel').classList.remove('hidden');
    $('userArea').innerHTML = `${esc(user.email)} <button id="logoutBtn" class="secondary small-btn">退出</button>`;
    $('adminLink').classList.toggle('hidden', !isAdmin); $('profileEmail').textContent = user.email; $('profileUid').textContent = user.uid;
    startStreams();
  } catch (err) {
    await signOut(auth);
    $('authMessage').textContent = `无法验证账号权限：${humanError(err)}`;
  }
});
function startStreams() {
  const publicPosts = query(collection(db, 'posts'), where('status', '==', 'visible'), orderBy('createdAt', 'desc'), limit(100));
  stops.push(onSnapshot(publicPosts, snap => {
    $('feed').innerHTML = snap.docs.map(d => postHtml(d.id, d.data())).join('') || empty('还没有动态，来发布第一条吧。');
  }, err => toast(humanError(err))));
  const groupChat = query(collection(db, 'chats'), where('kind', '==', 'group'), where('status', '==', 'visible'), orderBy('createdAt', 'desc'), limit(100));
  stops.push(onSnapshot(groupChat, snap => {
    $('groupMessages').innerHTML = snap.docs.map(d => messageHtml(d.data())).join('') || empty('群聊还没有消息');
  }, err => toast(humanError(err))));
  const privateChat = query(collection(db, 'chats'), where('kind', '==', 'direct'), where('members', 'array-contains', currentUser.uid), orderBy('createdAt', 'desc'), limit(100));
  stops.push(onSnapshot(privateChat, snap => {
    $('directMessages').innerHTML = snap.docs.map(d => messageHtml(d.data())).join('') || empty('还没有私聊消息');
  }, err => toast(humanError(err))));
  if (isAdmin) startAdmin();
}
function postHtml(id, p) { return `<article class="post"><div class="post-meta"><span>${esc(p.author || '社区成员')}</span><time>${dateText(p.createdAt)}</time></div><div class="post-content">${esc(p.text)}</div><div class="post-actions"><button class="secondary small-btn" data-action="report" data-id="${id}">举报</button></div></article>`; }
function messageHtml(m) { return `<article class="post"><div class="post-meta"><span>${esc(m.author || '成员')}</span><time>${dateText(m.createdAt)}</time></div><div class="post-content">${esc(m.text)}</div></article>`; }
function empty(text) { return `<p class="muted">${text}</p>`; }
function startAdmin() {
  const postQuery = query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(100));
  stops.push(onSnapshot(postQuery, snap => {
    $('adminPosts').innerHTML = snap.docs.map(d => { const p = d.data(); return adminRow(d.id, p, 'post'); }).join('') || empty('暂无动态');
  }, err => toast(humanError(err))));
  const groupQuery = query(collection(db, 'chats'), where('kind', '==', 'group'), orderBy('createdAt', 'desc'), limit(100));
  stops.push(onSnapshot(groupQuery, snap => {
    $('adminGroups').innerHTML = snap.docs.map(d => { const m = d.data(); return adminRow(d.id, m, 'chat'); }).join('') || empty('暂无群聊消息');
  }, err => toast(humanError(err))));
  stops.push(onSnapshot(query(collection(db, 'reports'), where('state', '==', 'open'), limit(100)), snap => {
    $('adminReports').innerHTML = snap.docs.map(d => { const r = d.data(); return `<div class="admin-row"><div><strong>举报内容 ${esc(r.itemId)}</strong><div class="post-content">${esc(r.reason)}</div></div><button class="secondary small-btn" data-action="close-report" data-id="${d.id}">关闭举报</button></div>`; }).join('') || empty('暂无待处理举报');
  }, err => toast(humanError(err))));
  stops.push(onSnapshot(query(collection(db, 'users'), limit(200)), snap => {
    $('adminUsers').innerHTML = snap.docs.map(d => { const u = d.data(); return `<div class="admin-row"><div>${esc(u.email || d.id)} <span class="muted">${u.banned ? '已封禁' : ''}</span></div>${u.admin ? '<span class="muted">管理员</span>' : `<button class="secondary ${u.banned ? '' : 'danger'} small-btn" data-action="${u.banned ? 'unban' : 'ban'}" data-uid="${d.id}">${u.banned ? '解封' : '封禁'}</button>`}</div>`; }).join('');
  }, err => toast(humanError(err))));
}
function adminRow(id, item, kind) {
  const removed = item.status === 'removed', action = kind === 'post' ? 'moderate-post' : 'moderate-chat';
  return `<div class="admin-row"><div><div class="post-meta"><span>${esc(item.author || item.uid || '成员')}</span><span>${removed ? '已移除' : '正常'} · ${dateText(item.createdAt)}</span></div><div class="post-content">${esc(item.text)}</div></div><button class="secondary small-btn" data-action="${action}" data-status="${removed ? 'visible' : 'removed'}" data-id="${id}">${removed ? '恢复' : '移除'}</button></div>`;
}
function humanError(err) { return ({'auth/invalid-credential':'邮箱或密码不正确。','auth/email-already-in-use':'该邮箱已经注册。','auth/weak-password':'密码至少需要 6 位。','auth/invalid-email':'邮箱格式不正确。','permission-denied':'当前账号没有执行此操作的权限。','auth/too-many-requests':'尝试次数过多，请稍后再试。'})[err.code] || err.message || '操作失败'; }

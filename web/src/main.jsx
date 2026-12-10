import React, { useEffect, useMemo, useState } from 'react'; import { createRoot } from 'react-dom/client'; import { Activity, Users, Dumbbell, Wallet, CalendarCheck, UserRound, ClipboardList, ChartNoAxesCombined, Settings, LogOut, Menu, Search, Plus, RefreshCw, CheckCircle2, AlertCircle, LayoutDashboard, Package, FileText, ChevronRight, Eye, EyeOff, Clock, Inbox } from 'lucide-react'; import './style.css';
const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const nav = [['Overview', 'dashboard', LayoutDashboard, ['admin', 'trainer', 'member']], ['My Profile', 'profile', UserRound, ['admin', 'trainer', 'member']], ['Members', 'members', Users, ['admin']], ['Memberships', 'memberships', CalendarCheck, ['admin', 'member']], ['Plans', 'plans', ClipboardList, ['admin', 'member']], ['Plan requests', 'plan-requests', Inbox, ['admin', 'member']], ['Payments', 'payments', Wallet, ['admin', 'member']], ['Attendance', 'attendance', Activity, ['admin']], ['Trainers', 'trainers', UserRound, ['admin']], ['Workouts', 'workouts', Dumbbell, ['admin', 'trainer', 'member']], ['Progress', 'progress', ChartNoAxesCombined, ['admin', 'trainer', 'member']], ['Equipment', 'equipment', Package, ['admin']], ['Maintenance', 'maintenance', Settings, ['admin']], ['Reports', 'reports', FileText, ['admin']]];
const pageFromPath = () => {
    const p = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    return nav.some(n => n[1] === p) ? p : 'dashboard';
};
const pathForPage = key => key === 'dashboard' ? '/' : '/' + key;
function App() {
    const [token, setToken] = useState(localStorage.getItem('gf_token') || ''); const [user, setUser] = useState(JSON.parse(localStorage.getItem('gf_user') || 'null')); const [page, setPage] = useState(pageFromPath); const [data, setData] = useState([]); const [stats, setStats] = useState(null); const [busy, setBusy] = useState(false); const [notice, setNotice] = useState(''); const [error, setError] = useState(''); const [mobile, setMobile] = useState(false); const [search, setSearch] = useState(''); const [showPass, setShowPass] = useState(false); const [authMode, setAuthMode] = useState('login'); const [authNotice, setAuthNotice] = useState('');
    const request = async (path, opts = {}) => { const r = await fetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opts.headers || {}) } }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || 'Request failed'); return j; };
    const logout = () => { localStorage.removeItem('gf_token'); localStorage.removeItem('gf_user'); setToken(''); setUser(null); setData([]); navigate('dashboard', true); };
    useEffect(() => { if (!token) return; request('/auth/me').then(x => setUser(x.user)).catch(logout); }, [token]);
    const load = async () => { if (!token) return; const allowed = nav.find(n => n[1] === page)?.[3] || []; if (user && !allowed.includes(user.role)) return; setBusy(true); setError(''); try { if (page === 'dashboard') { setStats(await request('/dashboard')); setData([]); } else if (page === 'profile') { setData([]); } else { const d = await request('/' + page); setData(Array.isArray(d) ? d : []); } } catch (e) { setError(e.message); } finally { setBusy(false); } };
    useEffect(() => { load(); }, [page, token]);
    const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 3500) };
    const submit = async (path, body, method = 'POST') => { try { await request(path, { method, body: JSON.stringify(body) }); flash('Saved successfully.'); load(); return true; } catch (e) { setError(e.message); return false; } };
    const login = async e => { e.preventDefault(); const fd = new FormData(e.currentTarget); setError(''); setAuthNotice(''); try { const d = await request('/auth/login', { method: 'POST', body: JSON.stringify({ email: fd.get('email'), password: fd.get('password') }) }); localStorage.setItem('gf_token', d.token); localStorage.setItem('gf_user', JSON.stringify(d.user)); setToken(d.token); setUser(d.user); navigate(pageFromPath(), true); } catch (e) { setError(e.message); } };
    const register = async e => { e.preventDefault(); setError(''); setAuthNotice(''); const fd = new FormData(e.currentTarget); if (fd.get('password') !== fd.get('confirm_password')) { setError('Passwords do not match.'); return; } try { await request('/auth/register', { method: 'POST', body: JSON.stringify({ full_name: fd.get('full_name'), email: fd.get('email'), password: fd.get('password'), phone: fd.get('phone'), date_of_birth: fd.get('date_of_birth') || null, gender: fd.get('gender') || null, address: fd.get('address') }) }); setAuthMode('login'); setAuthNotice('Your member account has been created. Sign in with your email and password.'); } catch (e) { setError(e.message); } };
    const filtered = useMemo(() => data.filter(x => JSON.stringify(x).toLowerCase().includes(search.toLowerCase())), [data, search]);
    const navigate = (key, replace = false) => {
        setPage(key);
        const url = pathForPage(key);
        if (window.location.pathname !== url)
            window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
    };
    useEffect(() => {
        const onPop = () => setPage(pageFromPath());
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, []);
    useEffect(() => {
        const url = pathForPage(pageFromPath());
        if (window.location.pathname !== url) window.history.replaceState({}, '', url);
    }, []);
    useEffect(() => {
        if (!user) return;
        const allowed = nav.find(n => n[1] === page)?.[3] || [];
        if (!allowed.includes(user.role)) navigate('dashboard', true);
    }, [page, user]);
    useEffect(() => {
        document.title = `GymFlow — ${nav.find(n => n[1] === page)?.[0] || 'Overview'}`;
    }, [page]);
    useEffect(() => {
        const onKey = e => { if (e.key === 'Escape') setMobile(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
    useEffect(() => {
        const onResize = () => { if (window.innerWidth > 900) setMobile(false); };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);
    useEffect(() => {
        document.body.style.overflow = mobile ? 'hidden' : '';
        return () => { document.body.style.overflow = ''; };
    }, [mobile]);
    if (!token || !user) return <div className="login-shell"><div className="login-art"><div className="brand"><span className="brand-mark">G</span><span>GYMFLOW</span></div><div className="art-copy"><p className="eyebrow">YOUR GYM. UNDER CONTROL.</p><h1>Train hard.<br /><em>Manage smarter.</em></h1><p>One clear view of your members, memberships, payments and performance.</p></div><div className="art-foot">GYMFLOW MANAGEMENT SUITE <span>01 / 01</span></div></div><div className="login-panel"><div className="login-box"><div className="mobile-brand brand"><span className="brand-mark">G</span><span>GYMFLOW</span></div><p className="eyebrow">{authMode === 'login' ? 'WELCOME BACK' : 'JOIN GYMFLOW'}</p><h2>{authMode === 'login' ? 'Sign in to your workspace' : 'Create your member account'}</h2><p className="muted">{authMode === 'login' ? 'Enter your account details to continue.' : 'Register as a gym member to access your fitness workspace.'}</p>{authNotice && <div className="alert success"><CheckCircle2 size={17} />{authNotice}</div>}{error && <div className="alert error"><AlertCircle size={17} />{error}</div>}{authMode === 'login' ? <form onSubmit={login} className="stack"><label>Email address<input name="email" type="email" placeholder="you@gymflow.com" required autoComplete="username" /></label><label>Password<div className="password"><input name="password" type={showPass ? 'text' : 'password'} placeholder="Enter your password" required autoComplete="current-password" /><button type="button" className="icon-button" onClick={() => setShowPass(!showPass)}>{showPass ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label><button className="primary full">Sign in <ChevronRight size={17} /></button></form> : <form onSubmit={register} className="stack register-form"><label>Full name<input name="full_name" type="text" placeholder="Your full name" minLength="2" maxLength="120" required autoComplete="name" /></label><label>Email address<input name="email" type="email" placeholder="you@example.com" required autoComplete="email" /></label><label>Phone number<input name="phone" type="tel" placeholder="98XXXXXXXX" maxLength="30" autoComplete="tel" /></label><div className="register-row"><label>Date of birth<input name="date_of_birth" type="date" /></label><label>Gender<select name="gender" defaultValue=""><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></label></div><label>Address<input name="address" type="text" placeholder="Your address" maxLength="255" autoComplete="street-address" /></label><label>Password<input name="password" type="password" placeholder="At least 8 characters" minLength="8" maxLength="72" required autoComplete="new-password" /></label><label>Confirm password<input name="confirm_password" type="password" placeholder="Enter password again" minLength="8" required autoComplete="new-password" /></label><button className="primary full">Create member account <ChevronRight size={17} /></button></form>}<p className="auth-switch">{authMode === 'login' ? <>New to GymFlow? <button type="button" onClick={() => { setAuthMode('register'); setError(''); setAuthNotice(''); }}>Create a member account</button></> : <>Already registered? <button type="button" onClick={() => { setAuthMode('login'); setError(''); setAuthNotice(''); }}>Sign in</button></>}</p><p className="login-note">Public registration creates member accounts only. Trainer and administrator accounts must be created by an authorized administrator.</p></div></div></div>;
    const title = nav.find(n => n[1] === page)?.[0] || 'Overview'; const role = user.role; const visible = nav.filter(n => n[3].includes(role));
    return <div className="app-shell"><aside className={`sidebar ${mobile ? 'open' : ''}`}><div className="brand"><span className="brand-mark">G</span><span>GYMFLOW</span></div><div className="side-label">WORKSPACE</div><nav>{visible.map(([label, key, Icon]) => <button key={key} className={`nav-item ${page === key ? 'active' : ''}`} onClick={() => { navigate(key); setMobile(false); setSearch(''); }}><Icon size={18} /><span>{label}</span>{page === key && <span className="nav-dot" />}</button>)}</nav><div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><Activity size={18} /></div><strong>Keep your gym moving</strong><p>All your daily operations, in one place.</p></div><button className="nav-item logout" onClick={logout}><LogOut size={18} />Sign out</button></div></aside><div className={`sidebar-overlay ${mobile ? 'open' : ''}`} onClick={() => setMobile(false)} /><main className="main"><header className="topbar"><button className="mobile-menu icon-button" onClick={() => setMobile(!mobile)}><Menu /></button><div className="crumb">Workspace <span>/</span> <strong>{title}</strong></div><div className="top-user"><div className="avatar">{user.name?.split(' ').map(x => x[0]).slice(0, 2).join('')}</div><div><strong>{user.name}</strong><small>{role}</small></div></div></header><section className="content"><div className="page-heading"><div><p className="eyebrow">GYMFLOW / {role.toUpperCase()}</p><h1>{page === 'dashboard' ? `Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${user.name?.split(' ')[0]}` : title}</h1><p className="muted">{page === 'dashboard' ? 'Here’s what is happening at your gym today.' : `Manage and review ${title.toLowerCase()} records.`}</p></div><button className="secondary" onClick={load}><RefreshCw size={16} /> Refresh</button></div>
        {notice && <div className="alert success"><CheckCircle2 size={17} />{notice}</div>}{error && <div className="alert error"><AlertCircle size={17} />{error}<button onClick={() => setError('')}>Dismiss</button></div>}
        {page === 'dashboard' ? <Dashboard stats={stats} role={role} /> : page === 'profile' ? <Profile user={user} setUser={setUser} request={request} flash={flash} /> : <Module page={page} data={filtered} allData={data} search={search} setSearch={setSearch} busy={busy} request={request} submit={submit} role={role} flash={flash} load={load} />}
        <footer>© {new Date().getFullYear()} GymFlow · Gym Management System <span>Built by Nirmal Basyal · Arjun Reshmi Magar · Bigya Mahat</span></footer></section></main></div>
}
function Profile({ user, setUser, request, flash }) {
    const formFrom = u => ({
        full_name: u.name || '', email: u.email || '', phone: u.phone || '',
        address: u.address || '', date_of_birth: u.date_of_birth || '', gender: u.gender || '',
        emergency_contact: u.emergency_contact || '', training_time: u.training_time || '', specialization: u.specialization || '', certification: u.certification || ''
    });
    const [form, setForm] = useState(() => formFrom(user));
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [passwordForm, setPasswordForm] = useState({
        current_password: '',
        new_password: '',
        confirm_password: ''
    });
    const [passwordError, setPasswordError] = useState('');
    const [passwordSaving, setPasswordSaving] = useState(false);

    useEffect(() => { setForm(formFrom(user)); }, [user]);

    const changePassword = async e => {
        e.preventDefault();
        setPasswordError('');

        if (passwordForm.new_password !== passwordForm.confirm_password) {
            setPasswordError('New passwords do not match.');
            return;
        }

        if (passwordForm.new_password.length < 8) {
            setPasswordError('New password must contain at least 8 characters.');
            return;
        }

        setPasswordSaving(true);
        try {
            await request('/auth/change-password', {
                method: 'POST',
                body: JSON.stringify({
                    current_password: passwordForm.current_password,
                    new_password: passwordForm.new_password
                })
            });
            setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
            flash('Password changed successfully.');
        } catch (e) {
            setPasswordError(e.message);
        } finally {
            setPasswordSaving(false);
        }
    };

    const saveProfile = async e => {
        e.preventDefault();
        setError('');
        setSaving(true);
        try {
            const result = await request('/auth/profile', {
                method: 'PUT',
                body: JSON.stringify(form)
            });
            setUser(result.user);
            localStorage.setItem('gf_user', JSON.stringify(result.user));
            setForm(formFrom(result.user));
            flash('Profile updated successfully.');
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    return <>
        <div className="panel" style={{ maxWidth: 720 }}>
        <div className="panel-head">
            <div><h3>Personal information</h3><p>Update your GymFlow account details.</p></div>
        </div>
        {error && <div className="alert error">{error}</div>}
        <form className="stack" onSubmit={saveProfile}>
            <label>Full name<input required minLength="2" maxLength="120" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></label>
            <label>Email address<input required type="email" maxLength="190" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
            <label>Phone number<input type="tel" maxLength="30" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
            {user.role === 'member' && <>
                <label>Address<input type="text" maxLength="255" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></label>
                <div className="form-grid">
                    <label>Date of birth<input type="date" value={form.date_of_birth} onChange={e => setForm({ ...form, date_of_birth: e.target.value })} /></label>
                    <label>Gender<select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></label>
                    <label>Emergency contact<input type="text" maxLength="120" value={form.emergency_contact} onChange={e => setForm({ ...form, emergency_contact: e.target.value })} /></label>
                    <label>Training time<input type="text" maxLength="40" placeholder="e.g. 06:00–07:00" value={form.training_time} onChange={e => setForm({ ...form, training_time: e.target.value })} /></label>
                </div>
            </>}
            {user.role === 'trainer' && <div className="form-grid">
                <label>Specialization<input type="text" maxLength="120" value={form.specialization} onChange={e => setForm({ ...form, specialization: e.target.value })} /></label>
                <label>Certification<input type="text" maxLength="180" value={form.certification} onChange={e => setForm({ ...form, certification: e.target.value })} /></label>
            </div>}
            <div><small className="muted">Account role: {user.role}{user.joined_on ? ` · Joined ${user.joined_on}` : ''}{user.hire_date ? ` · Hired ${user.hire_date}` : ''}</small></div>
            <div className="form-actions"><button className="primary" disabled={saving}>{saving ? 'Saving...' : 'Save profile'}</button></div>
        </form>
    </div>
    <div className="panel" style={{ maxWidth: 720, marginTop: 16 }}>
        <div className="panel-head">
            <div><h3>Change password</h3><p>Verify your current password before setting a new one.</p></div>
        </div>
        {passwordError && <div className="alert error">{passwordError}</div>}
        <form className="stack" onSubmit={changePassword}>
            <label>Current password<input required type="password" autoComplete="current-password" value={passwordForm.current_password} onChange={e => setPasswordForm({ ...passwordForm, current_password: e.target.value })} /></label>
            <label>New password<input required type="password" minLength="8" maxLength="72" autoComplete="new-password" value={passwordForm.new_password} onChange={e => setPasswordForm({ ...passwordForm, new_password: e.target.value })} /></label>
            <label>Confirm new password<input required type="password" minLength="8" maxLength="72" autoComplete="new-password" value={passwordForm.confirm_password} onChange={e => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })} /></label>
            <div className="form-actions"><button className="primary" disabled={passwordSaving}>{passwordSaving ? 'Updating...' : 'Change password'}</button></div>
        </form>
    </div>
    </>;
}

function MemberOverview({ stats }) {
    const s = stats || {};
    const m = s.membership;
    const c = s.counts || {};
    const cards = [
        ['Membership', m?.plan_name || '—', CalendarCheck, m ? 'Current plan' : 'No active plan'],
        ['Days remaining', m?.daysLeft != null ? m.daysLeft : '—', Activity, m ? `Until ${m.end_date}` : 'Choose a plan'],
        ['Assigned workouts', c.workouts ?? '—', Dumbbell, 'Shared by your trainer'],
        ['Progress logs', c.progress ?? '—', ChartNoAxesCombined, 'Measurements recorded'],
        ['Payments', c.payments ?? '—', Wallet, 'Transactions made'],
        ['My trainer', s.trainer || '—', UserRound, s.trainer ? 'Assigned to you' : 'Not assigned yet']
    ];
    return <>
        <div className="stats-grid">
            {cards.map(([label, value, Icon, sub], i) => <div className="stat-card" key={label}><div className="stat-top"><span>{label}</span><div className={`stat-icon i${i}`}><Icon size={18} /></div></div><strong>{value}</strong><small>{sub}</small></div>)}
        </div>
        <div className="dashboard-lower">
            <div className="panel">
                <div className="panel-head"><div><h3>My membership</h3><p>Your current plan and coverage.</p></div>{m && <span className={`status ${m.status}`}>{m.status}</span>}</div>
                <div className="operation-list">
                    <div><span className="op-icon"><ClipboardList /></span><div><strong>{m?.plan_name || 'No active membership'}</strong><small>{m ? `${m.start_date} → ${m.end_date}` : 'Choose a plan from the Plans page'}</small></div><span className="op-status">{m?.daysLeft != null ? `${m.daysLeft}d left` : ''}</span></div>
                    <div><span className="op-icon"><UserRound /></span><div><strong>{s.trainer || 'No trainer assigned'}</strong><small>{s.trainer ? 'Your training partner' : 'A trainer will be assigned soon'}</small></div></div>
                    <div><span className="op-icon"><Clock /></span><div><strong>{s.training_time || 'No time slot set'}</strong><small>{s.training_time ? 'Your training time' : 'Ask your gym to set one'}</small></div></div>
                </div>
            </div>
            <div className="panel">
                <div className="panel-head"><div><h3>Recent progress</h3><p>Your latest measurements.</p></div></div>
                {s.latestProgress ? <div className="operation-list">
                    <div><span className="op-icon"><ChartNoAxesCombined /></span><div><strong>{s.latestProgress.weight_kg != null ? `${s.latestProgress.weight_kg} kg` : '—'}</strong><small>Weight · {s.latestProgress.recorded_on}</small></div></div>
                    <div><span className="op-icon"><Activity /></span><div><strong>{s.latestProgress.body_fat_percent != null ? `${s.latestProgress.body_fat_percent}%` : '—'}</strong><small>Body fat percentage</small></div></div>
                </div> : <p className="muted">No progress recorded yet. Add an entry from the Progress page.</p>}
            </div>
        </div>
        <div className="dashboard-lower">
            <div className="panel">
                <div className="panel-head"><div><h3>Assigned workouts</h3><p>Plans your trainer shared with you.</p></div></div>
                {s.recentWorkouts?.length ? <div className="operation-list">
                    {s.recentWorkouts.map((w, i) => <div key={i}><span className="op-icon"><Dumbbell /></span><div><strong>{w.title}</strong><small>{w.difficulty} · assigned {String(w.assigned_at).slice(0, 10)}</small></div><span className="op-status">{w.target_date ? `due ${w.target_date}` : ''}</span></div>)}
                </div> : <p className="muted">No workouts assigned yet.</p>}
            </div>
            <div className="panel note-panel">
                <p className="eyebrow">STAY ON TRACK</p>
                <div className="system-ok"><CheckCircle2 size={21} /><strong>Keep your gym moving</strong></div>
                <p>Log your measurements regularly so your trainer can fine-tune your plan.</p>
                <div className="note-divider" />
                <small>Visit My Profile to keep your personal details up to date.</small>
            </div>
        </div>
    </>;
}
function TrainerOverview({ stats }) {
    const s = stats || {};
    const cards = [
        ['Assigned members', s.assignedMembers ?? '—', Users, 'Your training roster'],
        ['Workout plans', s.workoutPlans ?? '—', Dumbbell, 'Programs you created'],
        ['Due this week', s.dueSoon ?? '—', Clock, 'Targets in the next 7 days'],
        ['Total assignments', s.totalAssignments ?? '—', ClipboardList, 'Workouts handed out'],
        ['Member progress', s.progressLogs ?? '—', ChartNoAxesCombined, 'Measurements logged'],
        ['Check-ins today', s.checkinsToday ?? '—', Activity, 'Roster members in today']
    ];
    return <>
        <div className="stats-grid">
            {cards.map(([label, value, Icon, sub], i) => <div className="stat-card" key={label}><div className="stat-top"><span>{label}</span><div className={`stat-icon i${i}`}><Icon size={18} /></div></div><strong>{value}</strong><small>{sub}</small></div>)}
        </div>
        <div className="dashboard-lower">
            <div className="panel">
                <div className="panel-head"><div><h3>My members</h3><p>Members assigned to your roster.</p></div><span className="live-pill"><i /> {s.assignedMembers ?? 0} assigned</span></div>
                {s.members?.length ? <div className="operation-list">
                    {s.members.map((m, i) => <div key={i}><span className="op-icon"><UserRound /></span><div><strong>{m.name}</strong><small>{m.training_time ? `Training slot ${m.training_time}` : 'No time slot set yet'}</small></div><span className="op-status">since {String(m.assigned_at).slice(0, 10)}</span></div>)}
                </div> : <p className="muted">No members assigned to you yet. An administrator assigns members from the Trainers page.</p>}
            </div>
            <div className="panel">
                <div className="panel-head"><div><h3>Due this week</h3><p>Workouts with a target date coming up.</p></div></div>
                {s.dueList?.length ? <div className="operation-list">
                    {s.dueList.map((d, i) => <div key={i}><span className="op-icon"><Clock /></span><div><strong>{d.title}</strong><small>{d.member_name}</small></div><span className="op-status">due {d.target_date}</span></div>)}
                </div> : <p className="muted">Nothing due in the next 7 days. Assign target dates when you hand out a workout.</p>}
            </div>
        </div>
        <div className="dashboard-lower">
            <div className="panel">
                <div className="panel-head"><div><h3>Recent workout plans</h3><p>Programs you have built lately.</p></div></div>
                {s.recentPlans?.length ? <div className="operation-list">
                    {s.recentPlans.map((w, i) => <div key={i}><span className="op-icon"><Dumbbell /></span><div><strong>{w.title}</strong><small>{w.difficulty} · created {String(w.created_at).slice(0, 10)}</small></div><span className="op-status">{w.assigned} assigned</span></div>)}
                </div> : <p className="muted">Create your first workout plan from the Workouts page.</p>}
            </div>
            <div className="panel note-panel">
                <p className="eyebrow">TRAINER HUB</p>
                <div className="system-ok"><CheckCircle2 size={21} /><strong>You’re in the loop</strong></div>
                <p>Build workout programs, assign them to your members and keep the targets due this week on track.</p>
                <div className="note-divider" />
                <small>Open Workouts to create a program, or Progress to log your members’ measurements.</small>
            </div>
        </div>
    </>;
}
function Dashboard({ stats, role }) { if (role === 'member') return <MemberOverview stats={stats} />; if (role === 'trainer') return <TrainerOverview stats={stats} />; if (role !== 'admin') return <div className="welcome-card"><div className="welcome-mark"><Activity size={26} /></div><h2>Your fitness workspace</h2><p>Use the navigation to view your memberships, workout plans and progress.</p></div>; const cards = [['Total members', stats?.members ?? '—', Users], ['Active memberships', stats?.activeMemberships ?? '—', CalendarCheck], ['Trainers', stats?.trainers ?? '—', UserRound], ['Revenue this month', stats ? `NPR ${Number(stats.monthlyRevenue).toLocaleString()}` : '—', Wallet], ['Today’s check-ins', stats?.todayAttendance ?? '—', Activity], ['Expiring in 7 days', stats?.expiringSoon ?? '—', AlertCircle]]; return <><div className="stats-grid">{cards.map(([label, value, Icon], i) => <div className="stat-card" key={label}><div className="stat-top"><span>{label}</span><div className={`stat-icon i${i}`}><Icon size={18} /></div></div><strong>{value}</strong><small>{i === 3 ? 'Collected payments' : i === 5 ? 'Requires follow-up' : 'Current records'}</small></div>)}</div><div className="dashboard-lower"><div className="panel"><div className="panel-head"><div><h3>Operations overview</h3><p>Keep an eye on your gym’s daily activity.</p></div><span className="live-pill"><i /> Live data</span></div><div className="operation-list"><div><span className="op-icon"><Users /></span><div><strong>Member management</strong><small>Register and maintain member profiles</small></div><span className="op-status">US01</span></div><div><span className="op-icon"><Wallet /></span><div><strong>Payments & memberships</strong><small>Track renewals and payment records</small></div><span className="op-status">US03–04</span></div><div><span className="op-icon"><Dumbbell /></span><div><strong>Training & progress</strong><small>Support trainers and member goals</small></div><span className="op-status">US07–08</span></div></div></div><div className="panel note-panel"><p className="eyebrow">SYSTEM STATUS</p><div className="system-ok"><CheckCircle2 size={21} /><strong>Workspace connected</strong></div><p>Dashboard values are retrieved from your MySQL database through the GymFlow API.</p><div className="note-divider" /><small>For production launch, replace demo credentials, configure HTTPS and create database backups.</small></div></div></> }
const configs = { members: { endpoint: 'members', label: 'Member', fields: [['full_name', 'Full name', 'text', true], ['email', 'Email', 'email', true], ['password', 'Temporary password', 'password', true], ['phone', 'Phone', 'text'], ['date_of_birth', 'Date of birth', 'date'], ['gender', 'Gender', 'text'], ['address', 'Address', 'text'], ['emergency_contact', 'Emergency contact', 'text'], ['training_time', 'Training time (e.g. 06:00–07:00)', 'text']], cols: ['id', 'full_name', 'email', 'phone', 'training_time', 'status', 'joined_on'], admin: true }, plans: { endpoint: 'plans', label: 'Membership plan', fields: [['name', 'Plan name', 'text', true], ['duration_days', 'Duration (days)', 'number', true], ['price', 'Price (NPR)', 'number', true], ['description', 'Description', 'text']], cols: ['id', 'name', 'duration_days', 'price', 'status'] }, memberships: { endpoint: 'memberships', label: 'Membership', fields: [['member_id', 'Member ID', 'number', true], ['plan_id', 'Plan ID', 'number', true], ['start_date', 'Start date', 'date']], cols: ['id', 'member_name', 'plan_name', 'start_date', 'end_date', 'status'] }, payments: { endpoint: 'payments', label: 'Payment', fields: [['member_id', 'Member ID (admin)', 'number'], ['amount', 'Amount (NPR)', 'number', true], ['method', 'Method', 'select', true, ['cash', 'card', 'bank_transfer', 'online']], ['membership_id', 'Membership ID', 'number'], ['reference_no', 'Reference number', 'text']], cols: ['id', 'member_name', 'amount', 'method', 'status', 'paid_at'] }, attendance: { endpoint: 'attendance', label: 'Check-in', fields: [['member_id', 'Member ID', 'number', true]], cols: ['id', 'member_name', 'check_in', 'check_out'] }, trainers: { endpoint: 'trainers', label: 'Trainer', fields: [['full_name', 'Full name', 'text', true], ['email', 'Email', 'email', true], ['password', 'Temporary password', 'password', true], ['phone', 'Phone', 'text'], ['specialization', 'Specialization', 'text'], ['certification', 'Certification', 'text']], cols: ['id', 'full_name', 'email', 'phone', 'specialization', 'status'] }, workouts: { endpoint: 'workouts', label: 'Workout plan', fields: [['title', 'Workout title', 'text', true], ['description', 'Description', 'text'], ['difficulty', 'Difficulty', 'select', true, ['beginner', 'intermediate', 'advanced']], ['member_id', 'Assign to member ID', 'number'], ['target_date', 'Target date', 'date']], cols: ['id', 'title', 'difficulty', 'member_name', 'trainer_name', 'target_date'] }, progress: { endpoint: 'progress', label: 'Progress entry', fields: [['member_id', 'Member ID (admin/trainer)', 'number'], ['weight_kg', 'Weight (kg)', 'number'], ['body_fat_percent', 'Body fat (%)', 'number'], ['recorded_on', 'Recorded on', 'date'], ['notes', 'Notes', 'text']], cols: ['id', 'member_name', 'recorded_on', 'weight_kg', 'body_fat_percent', 'notes'] }, equipment: { endpoint: 'equipment', label: 'Equipment', fields: [['name', 'Equipment name', 'text', true], ['category', 'Category', 'text'], ['purchase_date', 'Purchase date', 'date'], ['condition_status', 'Condition', 'select', true, ['good', 'needs_repair', 'out_of_service']], ['location', 'Location', 'text']], cols: ['id', 'name', 'category', 'condition_status', 'location', 'status'] }, maintenance: { endpoint: 'maintenance', label: 'Maintenance record', fields: [['equipment_id', 'Equipment ID', 'number', true], ['description', 'Description', 'text', true], ['maintenance_date', 'Maintenance date', 'date', true], ['cost', 'Cost (NPR)', 'number'], ['status', 'Status', 'select', true, ['scheduled', 'in_progress', 'completed']]], cols: ['id', 'equipment_name', 'description', 'maintenance_date', 'cost', 'status'] } };
function Module({ page, data, allData, search, setSearch, busy, request, submit, role, flash, load }) {
    const [csv, setCsv] = useState(false); const [cfg] = [configs[page]]; const [form, setForm] = useState({}); const [show, setShow] = useState(false); const [extra, setExtra] = useState(''); const [extraId, setExtraId] = useState(''); const [extraDate, setExtraDate] = useState(''); const [trainers, setTrainers] = useState([]); const [myRequests, setMyRequests] = useState([]);
    useEffect(() => { if (page === 'workouts' && role === 'admin') request('/trainers').then(setTrainers).catch(() => setTrainers([])); }, [page, role]);
    useEffect(() => { if (page === 'plans' && role === 'member') request('/plan-requests').then(setMyRequests).catch(() => setMyRequests([])); }, [page, role]);
    const reports = page === 'reports'; const baseFields = cfg?.fields || []; const fields = page === 'workouts' && role === 'admin' ? [['trainer_id', 'Trainer', 'select', true, trainers.filter(t => t.status !== 'inactive').map(t => ({ value: t.id, label: t.full_name }))], ...baseFields] : baseFields; const create = async e => {
        e.preventDefault(); const body = { ...form }; for (const k in body) if (body[k] === '') delete body[k];
        const endpoint = page === 'attendance'
            ? '/attendance/check-in'
            : '/' + cfg.endpoint;

        const ok = await submit(endpoint, body);
        if (ok) { setForm({}); setShow(false); }
    };
    const action = async (id, act, method = 'POST') => { try { await request(`/${cfg.endpoint}/${id}/${act}`, { method, body: JSON.stringify({}) }); flash('Action completed.'); load(); } catch (e) { alert(e.message) } };
    const setRecordStatus = async (row, status) => {
        const label = status === 'inactive' ? 'archive' : 'reactivate';
        if (!window.confirm(`Are you sure you want to ${label} this record? Historical records will be retained.`)) return;

        try {
            if (status === 'inactive') {
                await request(`/${cfg.endpoint}/${row.id}`, { method: 'DELETE' });
            } else {
                await request(`/${cfg.endpoint}/${row.id}`, {
                    method: 'PUT',
                    body: JSON.stringify({ status: 'active' })
                });
            }

            flash(status === 'inactive' ? 'Record archived successfully.' : 'Record reactivated successfully.');
            load();
        } catch (e) {
            alert(e.message);
        }
    };

    const removeWorkout = async row => {
        if (!window.confirm(`Remove workout plan "${row.title}"? This also deletes its member assignments and cannot be undone.`)) return;
        try {
            await request(`/${cfg.endpoint}/${row.id}`, { method: 'DELETE' });
            flash('Workout plan removed.');
            load();
        } catch (e) {
            alert(e.message);
        }
    };

    const requestPlan = async row => {
        if (!window.confirm(`Send a request to the admin for the "${row.name}" plan?`)) return;
        try {
            await request('/plan-requests', { method: 'POST', body: JSON.stringify({ plan_id: row.id }) });
            setMyRequests(await request('/plan-requests'));
            flash('Plan request sent to the admin.');
        } catch (e) { alert(e.message); }
    };
    const decide = async (id, act) => {
        if (!window.confirm(act === 'approve' ? 'Approve this request? A new active membership will be created for the member.' : 'Reject this plan request?')) return;
        try {
            await request(`/plan-requests/${id}/${act}`, { method: 'POST', body: JSON.stringify({}) });
            flash(act === 'approve' ? 'Request approved and the membership is now active.' : 'Request rejected.');
            load();
        } catch (e) { alert(e.message); }
    };
    const rowActions = row => {
        if (['members', 'trainers', 'plans', 'equipment'].includes(page)) return <button className="table-action" onClick={() => setRecordStatus(row, row.status === 'inactive' ? 'active' : 'inactive')}>{row.status === 'inactive' ? 'Reactivate' : 'Archive'}</button>;
        if (page === 'memberships') return row.status === 'inactive'
            ? <button className="table-action" onClick={() => setRecordStatus(row, 'active')}>Restore</button>
            : <><button className="table-action" onClick={() => action(row.id, 'renew')}>Renew</button><button className="table-action danger" style={{ marginLeft: 6 }} onClick={() => setRecordStatus(row, 'inactive')}>Archive</button></>;
        if (page === 'attendance') return <button className="table-action" onClick={() => action(row.id, 'check-out')}>Check out</button>;
        if (page === 'workouts' && role === 'admin') return <button className="table-action danger" onClick={() => removeWorkout(row)}>Remove</button>;
        if (page === 'plan-requests' && role === 'admin' && row.status === 'pending') return <><button className="table-action" onClick={() => decide(row.id, 'approve')}>Approve</button><button className="table-action danger" style={{ marginLeft: 6 }} onClick={() => decide(row.id, 'reject')}>Reject</button></>;
        return null;
    };

    if (reports) return <Reports request={request} />;
    if (page === 'plan-requests') return <><div className="toolbar"><div><h3>{role === 'admin' ? 'Plan requests' : 'My plan requests'}</h3><p>{role === 'admin' ? 'Members are asking for a plan. Approving one creates an active membership.' : 'Requests you have sent to the gym admin.'}</p></div><div className="toolbar-actions"><div className="search-box"><Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search requests..." /></div></div></div>
        <Table title={role === 'admin' ? 'Incoming requests' : 'Your request history'} rows={data} cols={role === 'admin' ? ['id', 'member_name', 'plan_name', 'price', 'duration_days', 'status', 'created_at', 'reviewed_by_name'] : ['id', 'plan_name', 'price', 'status', 'created_at', 'reviewed_at', 'note']} busy={busy} actions={rowActions} /></>;
    if (page === 'plans' && role === 'member') return <><Table title="Available membership plans" rows={data} cols={cfg.cols} busy={busy} actions={row => {
        const pending = myRequests.some(r => r.plan_id === row.id && r.status === 'pending');
        return pending ? <span className="status pending">Requested</span> : <button className="table-action" onClick={() => requestPlan(row)}>Request plan</button>;
    }} /><Table title="My plan requests" rows={myRequests} cols={['id', 'plan_name', 'price', 'status', 'created_at', 'reviewed_at']} busy={false} /></>;
    if (page === 'memberships' && role === 'member') return <Table title="My memberships" rows={data} cols={cfg.cols} busy={busy} />;
    if (page === 'payments' && role === 'member') return <Table title="My payment history" rows={data} cols={cfg.cols} busy={busy} />;
    if (page === 'workouts' && role === 'member') return <Table title="My assigned workout plans" rows={data} cols={cfg.cols} busy={busy} />;
    if (page === 'progress' && role === 'member') return <><div className="toolbar"><div><h3>Fitness progress</h3><p>Record your latest measurements.</p></div><button className="primary" onClick={() => setShow(!show)}><Plus size={16} /> Add progress</button></div>{show && <form className="form-card" onSubmit={create}><FieldList fields={cfg.fields.filter(f => !f[0].startsWith('member_id'))} form={form} setForm={setForm} /><button className="primary">Save progress</button></form>}<Table rows={data} cols={cfg.cols} busy={busy} /></>;
    return <><div className="toolbar"><div><h3>{page === 'attendance' ? 'Attendance log' : page === 'members' ? 'Member directory' : `${cfg.label} records`}</h3><p>{data.length} record{data.length === 1 ? '' : 's'} found</p></div><div className="toolbar-actions"><div className="search-box"><Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search records..." /></div>{cfg && <button className="primary" onClick={() => setShow(!show)}><Plus size={16} />{page === 'attendance' ? 'Check in' : `Add ${cfg.label.toLowerCase()}`}</button>}</div></div>
        {show && <form className="form-card" onSubmit={create}><div className="form-head"><div><h3>{page === 'attendance' ? 'Record member check-in' : `Create ${cfg.label.toLowerCase()}`}</h3><p>Complete the required fields below.</p></div><button type="button" className="icon-button" onClick={() => setShow(false)}>×</button></div><FieldList fields={fields} form={form} setForm={setForm} /><div className="form-actions"><button type="button" className="secondary" onClick={() => setShow(false)}>Cancel</button><button className="primary">Save record</button></div></form>}
        <Table rows={data} cols={cfg.cols} busy={busy} actions={rowActions} />{page === 'trainers' && <TrainerAssignmentPanel request={request} flash={flash} />}
    </>;
}
function TrainerAssignmentPanel({ request, flash }) {
    const [trainer, setTrainer] = useState(''), [member, setMember] = useState(''), [rows, setRows] = useState([]), [trainers, setTrainers] = useState([]), [members, setMembers] = useState([]), [err, setErr] = useState('');
    const load = () => request('/trainer-assignments').then(setRows).catch(e => setErr(e.message));
    useEffect(() => {
        load();
        request('/trainers').then(setTrainers).catch(() => setTrainers([]));
        request('/members').then(setMembers).catch(() => setMembers([]));
    }, []);
    const loadOf = id => rows.filter(r => r.trainer_id === id).length;
    const save = async e => {
        e.preventDefault(); setErr('');
        try {
            await request('/trainer-assignments', { method: 'POST', body: JSON.stringify({ trainer_id: trainer, member_id: member }) });
            setTrainer(''); setMember('');
            flash('Trainer assignment saved.');
            load();
        } catch (e) { setErr(e.message); }
    };
    return <div className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head"><div><h3>Trainer assignments</h3><p>Assign a trainer to a member. Each trainer can take a maximum of 2 members.</p></div></div>
        {err && <div className="alert error" style={{ marginTop: 12 }}>{err}</div>}
        <form onSubmit={save} className="assignment-form">
            <label>Trainer<select required value={trainer} onChange={e => setTrainer(e.target.value)}><option value="">Select trainer...</option>{trainers.filter(t => t.status !== 'inactive').map(t => { const n = loadOf(t.id); return <option key={t.id} value={t.id}>{t.full_name} — {n}/2 assigned{n >= 2 ? ' (full)' : ''}</option>; })}</select></label>
            <label>Member<select required value={member} onChange={e => setMember(e.target.value)}><option value="">Select member...</option>{members.filter(m => m.status !== 'inactive').map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}</select></label>
            <button className="primary">Assign trainer</button>
        </form>
        <Table rows={rows} cols={['id', 'trainer_name', 'member_name', 'assigned_at']} />
    </div>;
}
function FieldList({ fields, form, setForm }) { return <div className="form-grid">{fields.map(([key, label, type, required, opts]) => <label key={key}>{label}{type === 'select' ? <select required={!!required} value={form[key] || ''} onChange={e => setForm({ ...form, [key]: e.target.value })}><option value="">Select...</option>{opts.map(o => typeof o === 'object' ? <option key={o.value} value={o.value}>{o.label}</option> : <option key={o} value={o}>{o.replaceAll('_', ' ')}</option>)}</select> : <input required={!!required} type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined} value={form[key] || ''} onChange={e => setForm({ ...form, [key]: e.target.value })} placeholder={label} />}</label>)}</div> }
function Table({ rows, cols = [], busy, actions, title }) { return <>{title && <div className="table-title"><h3>{title}</h3></div>}<div className="table-wrap"><table><thead><tr>{cols.map(c => <th key={c}>{c.replaceAll('_', ' ')}</th>)}{actions && <th>Action</th>}</tr></thead><tbody>{busy ? <tr><td colSpan={cols.length + 1} className="empty">Loading records...</td></tr> : rows.length === 0 ? <tr><td colSpan={cols.length + 1} className="empty">No records found. Add your first record to get started.</td></tr> : rows.map((r, i) => <tr key={r.id || i}>{cols.map(c => <td key={c}>{r[c] === null || r[c] === undefined ? '—' : c === 'price' || c === 'amount' || c === 'cost' ? `NPR ${Number(r[c]).toLocaleString()}` : c === 'status' ? <span className={`status ${String(r[c]).toLowerCase()}`}>{r[c]}</span> : String(r[c])}</td>)}{actions && <td>{actions(r)}</td>}</tr>)}</tbody></table></div></> }
function Reports({ request }) { const [d, setD] = useState(null); const [e, setE] = useState(''); useEffect(() => { request('/reports').then(setD).catch(x => setE(x.message)); }, []); if (e) return <div className="alert error">{e}</div>; if (!d) return <div className="panel">Loading reports...</div>; return <div className="report-grid"><div className="panel"><h3>Membership summary</h3><Table rows={d.memberships} cols={['status', 'count']} /></div><div className="panel"><h3>Payment summary</h3><Table rows={d.payments} cols={['status', 'transactions', 'total']} /></div><div className="panel wide"><h3>Monthly revenue</h3><Table rows={d.monthlyRevenue} cols={['month', 'revenue']} /></div><div className="panel wide"><h3>Attendance — last 30 days</h3><Table rows={d.attendance} cols={['day', 'visits']} /></div></div> }

createRoot(document.getElementById('root')).render(<App />);

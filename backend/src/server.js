require('dotenv').config();
const express = require('express'), cors = require('cors'), helmet = require('helmet'), morgan = require('morgan'), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const db = require('./db'); const { auth, allow, asyncRoute } = require('./middleware');
const app = express();
app.use(helmet());
app.use(cors({
    origin: [
        'http://localhost:5173',
        'http://192.168.1.65:5173',
        'https://gymflow.amplify.app'
    ]
}));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));
const q = async (sql, params = []) => { const [rows] = await db.execute(sql, params); return rows; };
const one = async (sql, params = []) => { const rows = await q(sql, params); return rows[0] || null; };
const positiveId = v => /^\d+$/.test(String(v)) && Number(v) > 0;
const profileUser = async (id) => {
    const user = await one('SELECT id, full_name, email, role, phone, status FROM users WHERE id=?', [id]);
    if (!user) return null;
    let extra = {};
    if (user.role === 'member') {
        const m = await one('SELECT date_of_birth, gender, address, emergency_contact, training_time, joined_on FROM members WHERE user_id=?', [id]);
        if (m) extra = m;
    } else if (user.role === 'trainer') {
        const t = await one('SELECT specialization, certification, hire_date FROM trainers WHERE user_id=?', [id]);
        if (t) extra = t;
    }
    return { id: user.id, name: user.full_name, email: user.email, role: user.role, phone: user.phone, status: user.status, ...extra };
};
app.get('/api/health', asyncRoute(async (req, res) => { await db.query('SELECT 1'); res.json({ status: 'ok', service: 'GymFlow API', database: 'connected' }); }));
app.post('/api/auth/register', asyncRoute(async (req, res) => {
    const { full_name, email, password, phone, date_of_birth, gender, address } = req.body || {};
    const name = String(full_name || '').trim(), mail = String(email || '').trim().toLowerCase(), pass = String(password || '');
    if (name.length < 2 || name.length > 120) return res.status(400).json({ message: 'Full name must be between 2 and 120 characters' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) || mail.length > 190) return res.status(400).json({ message: 'Enter a valid email address' });
    if (pass.length < 8 || pass.length > 72) return res.status(400).json({ message: 'Password must contain 8 to 72 characters' });
    if (phone && String(phone).trim().length > 30) return res.status(400).json({ message: 'Phone number is too long' });
    if (gender && !['female', 'male', 'other', 'prefer_not_to_say'].includes(gender)) return res.status(400).json({ message: 'Select a valid gender option' });
    if (date_of_birth && !/^\d{4}-\d{2}-\d{2}$/.test(date_of_birth)) return res.status(400).json({ message: 'Date of birth must use YYYY-MM-DD format' });
    const hash = await bcrypt.hash(pass, 12); const c = await db.getConnection();
    try { await c.beginTransaction(); const [u] = await c.execute("INSERT INTO users(full_name,email,password_hash,role,phone) VALUES(?,?,?,'member',?)", [name, mail, hash, phone ? String(phone).trim() : null]); await c.execute('INSERT INTO members(user_id,date_of_birth,gender,address,joined_on) VALUES(?,?,?,?,CURDATE())', [u.insertId, date_of_birth || null, gender || null, address ? String(address).trim() : null]); await c.commit(); res.status(201).json({ message: 'Registration successful. You can now sign in.', user: { id: u.insertId, name, email: mail, role: 'member' } }); }
    catch (e) { await c.rollback(); if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'An account with this email address already exists' }); throw e; } finally { c.release(); }
}));
app.post('/api/auth/login', asyncRoute(async (req, res) => {
    const { email, password } = req.body || {}; if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
    const user = await one('SELECT id,full_name,email,password_hash,role,status FROM users WHERE email=?', [String(email).trim().toLowerCase()]);
    if (!user || user.status !== 'active' || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ message: 'Invalid email or password' });
    const token = jwt.sign({ id: user.id, name: user.full_name, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user: { id: user.id, name: user.full_name, email: user.email, role: user.role } });
}));
app.get('/api/auth/me', auth, asyncRoute(async (req, res) => {
    const user = await profileUser(req.user.id);
    if (!user) return res.status(404).json({ message: 'User account not found' });
    res.json({ user });
}));

app.put('/api/auth/profile', auth, asyncRoute(async (req, res) => {
    const b = req.body || {};
    const name = String(b.full_name || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const phone = b.phone == null || b.phone === '' ? null : String(b.phone).trim();
    const clean = (v, max) => (v == null || String(v).trim() === '') ? null : String(v).trim().slice(0, max);
    const gender = b.gender ? String(b.gender).trim() : null;
    const dob = b.date_of_birth ? String(b.date_of_birth).trim() : null;

    if (name.length < 2 || name.length > 120)
        return res.status(400).json({ message: 'Full name must be between 2 and 120 characters' });

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190)
        return res.status(400).json({ message: 'Enter a valid email address' });

    if (phone && phone.length > 30)
        return res.status(400).json({ message: 'Phone number is too long' });

    if (gender && !['female', 'male', 'other', 'prefer_not_to_say'].includes(gender))
        return res.status(400).json({ message: 'Select a valid gender option' });

    if (dob && !/^\d{4}-\d{2}-\d{2}$/.test(dob))
        return res.status(400).json({ message: 'Date of birth must use YYYY-MM-DD format' });

    try {
        const result = await q(
            'UPDATE users SET full_name=?, email=?, phone=? WHERE id=?',
            [name, email, phone, req.user.id]
        );

        if (!result.affectedRows)
            return res.status(404).json({ message: 'User account not found' });

        if (req.user.role === 'member') {
            await q(
                'INSERT INTO members(user_id,date_of_birth,gender,address,emergency_contact,training_time,joined_on) VALUES(?,?,?,?,?,?,CURDATE()) ON DUPLICATE KEY UPDATE date_of_birth=VALUES(date_of_birth),gender=VALUES(gender),address=VALUES(address),emergency_contact=VALUES(emergency_contact),training_time=VALUES(training_time)',
                [req.user.id, dob, gender, clean(b.address, 255), clean(b.emergency_contact, 120), clean(b.training_time, 40)]
            );
        } else if (req.user.role === 'trainer') {
            await q(
                'INSERT INTO trainers(user_id,specialization,certification,hire_date) VALUES(?,?,?,CURDATE()) ON DUPLICATE KEY UPDATE specialization=VALUES(specialization),certification=VALUES(certification)',
                [req.user.id, clean(b.specialization, 120), clean(b.certification, 180)]
            );
        }

        const user = await profileUser(req.user.id);
        res.json({ message: 'Profile updated successfully', user });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY')
            return res.status(409).json({ message: 'This email address is already in use' });
        throw error;
    }
}));

app.post('/api/auth/change-password', auth, asyncRoute(async (req, res) => { const { current_password, new_password } = req.body || {}; if (!current_password || !new_password || new_password.length < 8) return res.status(400).json({ message: 'Current password and a new password of at least 8 characters are required' }); const u = await one('SELECT password_hash FROM users WHERE id=?', [req.user.id]); if (!u || !(await bcrypt.compare(current_password, u.password_hash))) return res.status(400).json({ message: 'Current password is incorrect' }); await q('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(new_password, 12), req.user.id]); res.json({ message: 'Password changed successfully' }); }));
app.get('/api/dashboard', auth, asyncRoute(async (req, res) => {
    if (req.user.role === 'member') {
        const membership = await one(
            `SELECT p.name plan_name, ms.start_date, ms.end_date, ms.status
             FROM memberships ms
             JOIN membership_plans p ON p.id = ms.plan_id
             JOIN members m ON m.id = ms.member_id
             WHERE m.user_id = ?
             ORDER BY (ms.status = 'active') DESC, ms.end_date DESC
             LIMIT 1`, [req.user.id]);
        const daysLeft = membership ? Math.max(0, Math.ceil((new Date(membership.end_date) - Date.now()) / 86400000)) : null;
        const me = await one('SELECT training_time FROM members WHERE user_id = ?', [req.user.id]);
        const [workouts, progress, payments, trainer, recentWorkouts, latestProgress] = await Promise.all([
            one('SELECT COUNT(*) count FROM workout_assignments wa JOIN members m ON m.id = wa.member_id WHERE m.user_id = ?', [req.user.id]),
            one('SELECT COUNT(*) count FROM fitness_progress fp JOIN members m ON m.id = fp.member_id WHERE m.user_id = ?', [req.user.id]),
            one('SELECT COUNT(*) count FROM payments p JOIN members m ON m.id = p.member_id WHERE m.user_id = ?', [req.user.id]),
            one(`SELECT u.full_name name FROM trainer_assignments ta
                 JOIN trainers t ON t.id = ta.trainer_id
                 JOIN users u ON u.id = t.user_id
                 JOIN members m ON m.id = ta.member_id
                 WHERE m.user_id = ? ORDER BY ta.assigned_at DESC LIMIT 1`, [req.user.id]),
            q(`SELECT wp.title, wp.difficulty, wa.target_date, wa.assigned_at
               FROM workout_assignments wa
               JOIN workout_plans wp ON wp.id = wa.workout_plan_id
               JOIN members m ON m.id = wa.member_id
               WHERE m.user_id = ? ORDER BY wa.assigned_at DESC LIMIT 5`, [req.user.id]),
            one(`SELECT fp.recorded_on, fp.weight_kg, fp.body_fat_percent
               FROM fitness_progress fp
               JOIN members m ON m.id = fp.member_id
               WHERE m.user_id = ? ORDER BY fp.recorded_on DESC LIMIT 1`, [req.user.id])
        ]);
        return res.json({
            membership: membership ? { ...membership, daysLeft } : null,
            counts: { workouts: workouts.count, progress: progress.count, payments: payments.count },
            trainer: trainer ? trainer.name : null,
            training_time: me ? me.training_time : null,
            recentWorkouts,
            latestProgress
        });
    }
    if (req.user.role === 'trainer') {
        const t = await one('SELECT id FROM trainers WHERE user_id=?', [req.user.id]);
        if (!t) return res.json({ assignedMembers: 0, workoutPlans: 0, dueSoon: 0, totalAssignments: 0, progressLogs: 0, checkinsToday: 0, members: [], recentPlans: [], dueList: [] });
        const [assigned, plans, due, assignments, progress, checkins, members, recentPlans, dueList] = await Promise.all([
            one('SELECT COUNT(*) count FROM trainer_assignments WHERE trainer_id=?', [t.id]),
            one('SELECT COUNT(*) count FROM workout_plans WHERE trainer_id=?', [t.id]),
            one("SELECT COUNT(*) count FROM workout_assignments wa JOIN workout_plans wp ON wp.id=wa.workout_plan_id WHERE wp.trainer_id=? AND wa.target_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(),INTERVAL 7 DAY)", [t.id]),
            one('SELECT COUNT(*) count FROM workout_assignments wa JOIN workout_plans wp ON wp.id=wa.workout_plan_id WHERE wp.trainer_id=?', [t.id]),
            one('SELECT COUNT(*) count FROM fitness_progress fp JOIN trainer_assignments ta ON ta.member_id=fp.member_id WHERE ta.trainer_id=?', [t.id]),
            one('SELECT COUNT(*) count FROM attendance a JOIN trainer_assignments ta ON ta.member_id=a.member_id WHERE ta.trainer_id=? AND DATE(a.check_in)=CURDATE()', [t.id]),
            q(`SELECT u.full_name name, m.training_time, ta.assigned_at FROM trainer_assignments ta
               JOIN members m ON m.id=ta.member_id JOIN users u ON u.id=m.user_id
               WHERE ta.trainer_id=? ORDER BY ta.assigned_at DESC`, [t.id]),
            q(`SELECT wp.title, wp.difficulty, wp.created_at,
                  (SELECT COUNT(*) FROM workout_assignments wa WHERE wa.workout_plan_id=wp.id) assigned
               FROM workout_plans wp WHERE wp.trainer_id=? ORDER BY wp.created_at DESC LIMIT 5`, [t.id]),
            q(`SELECT wp.title, wa.target_date, u.full_name member_name
               FROM workout_assignments wa
               JOIN workout_plans wp ON wp.id=wa.workout_plan_id
               JOIN members m ON m.id=wa.member_id JOIN users u ON u.id=m.user_id
               WHERE wp.trainer_id=? AND wa.target_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(),INTERVAL 7 DAY)
               ORDER BY wa.target_date ASC LIMIT 5`, [t.id])
        ]);
        return res.json({
            assignedMembers: assigned.count, workoutPlans: plans.count, dueSoon: due.count,
            totalAssignments: assignments.count, progressLogs: progress.count, checkinsToday: checkins.count,
            members, recentPlans, dueList
        });
    }
    const [members, active, trainers, revenue, today, expiring] = await Promise.all([
        one('SELECT COUNT(*) count FROM members'), one("SELECT COUNT(*) count FROM memberships WHERE status='active' AND end_date>=CURDATE()"), one('SELECT COUNT(*) count FROM trainers'), one("SELECT COALESCE(SUM(amount),0) total FROM payments WHERE status='paid' AND MONTH(paid_at)=MONTH(CURRENT_DATE()) AND YEAR(paid_at)=YEAR(CURRENT_DATE())"), one('SELECT COUNT(*) count FROM attendance WHERE DATE(check_in)=CURDATE()'), one("SELECT COUNT(*) count FROM memberships WHERE status='active' AND end_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(),INTERVAL 7 DAY)")]);
    res.json({ members: members.count, activeMemberships: active.count, trainers: trainers.count, monthlyRevenue: revenue.total, todayAttendance: today.count, expiringSoon: expiring.count });
}));
// US01 Members
app.get('/api/members', auth, allow('admin'), asyncRoute(async (req, res) => res.json(await q(`SELECT m.id,m.user_id,u.full_name,u.email,u.phone,u.status,m.date_of_birth,m.gender,m.address,m.emergency_contact,m.training_time,m.joined_on FROM members m JOIN users u ON u.id=m.user_id ORDER BY m.id DESC`))));
app.post('/api/members', auth, allow('admin'), asyncRoute(async (req, res) => { const { full_name, email, password, phone, date_of_birth, gender, address, emergency_contact, training_time } = req.body; if (!full_name || !email || !password || password.length < 8) return res.status(400).json({ message: 'Name, email and a password of at least 8 characters are required' }); const hash = await bcrypt.hash(password, 12); const c = await db.getConnection(); try { await c.beginTransaction(); const [u] = await c.execute("INSERT INTO users(full_name,email,password_hash,role,phone) VALUES(?,?,?,'member',?)", [full_name, email.toLowerCase(), hash, phone || null]); const [m] = await c.execute('INSERT INTO members(user_id,date_of_birth,gender,address,emergency_contact,training_time,joined_on) VALUES(?,?,?,?,?,?,CURDATE())', [u.insertId, date_of_birth || null, gender || null, address || null, emergency_contact || null, training_time || null]); await c.commit(); res.status(201).json({ id: m.insertId, message: 'Member created' }); } catch (e) { await c.rollback(); throw e; } finally { c.release(); } }));
app.put('/api/members/:id', auth, allow('admin'), asyncRoute(async (req, res) => { if (!positiveId(req.params.id)) return res.status(400).json({ message: 'Invalid member ID' }); const { full_name, email, phone, status, date_of_birth, gender, address, emergency_contact, training_time } = req.body; const m = await one('SELECT user_id FROM members WHERE id=?', [req.params.id]); if (!m) return res.status(404).json({ message: 'Member not found' }); await q('UPDATE users SET full_name=COALESCE(?,full_name),email=COALESCE(?,email),phone=COALESCE(?,phone),status=COALESCE(?,status) WHERE id=?', [full_name || null, email || null, phone || null, status || null, m.user_id]); await q('UPDATE members SET date_of_birth=COALESCE(?,date_of_birth),gender=COALESCE(?,gender),address=COALESCE(?,address),emergency_contact=COALESCE(?,emergency_contact),training_time=COALESCE(?,training_time) WHERE id=?', [date_of_birth || null, gender || null, address || null, emergency_contact || null, training_time || null, req.params.id]); res.json({ message: 'Member updated' }); }));
app.delete('/api/members/:id', auth, allow('admin'), asyncRoute(async (req, res) => { const m = await one('SELECT user_id FROM members WHERE id=?', [req.params.id]); if (!m) return res.status(404).json({ message: 'Member not found' }); await q("UPDATE users SET status='inactive' WHERE id=?", [m.user_id]); res.json({ message: 'Member deactivated; historical records retained' }); }));
// US02/03 plans and memberships
app.get('/api/plans', auth, asyncRoute(async (req, res) => res.json(await q(req.user.role === 'admin' ? "SELECT * FROM membership_plans ORDER BY price" : "SELECT * FROM membership_plans WHERE status='active' ORDER BY price"))));
app.post('/api/plans', auth, allow('admin'), asyncRoute(async (req, res) => { const { name, duration_days, price, description } = req.body; if (!name || !Number.isInteger(+duration_days) || +duration_days < 1 || !Number.isFinite(+price) || +price < 0) return res.status(400).json({ message: 'Valid plan name, duration and price are required' }); const r = await q('INSERT INTO membership_plans(name,duration_days,price,description) VALUES(?,?,?,?)', [name, +duration_days, +price, description || null]); res.status(201).json({ id: r.insertId }); }));
app.delete('/api/plans/:id', auth, allow('admin'), asyncRoute(async (req, res) => {
    const result = await q(
        "UPDATE membership_plans SET status='inactive' WHERE id=?",
        [req.params.id]
    );

    if (!result.affectedRows)
        return res.status(404).json({ message: 'Membership plan not found' });

    res.json({ message: 'Membership plan archived; historical records retained' });
}));
app.put('/api/plans/:id', auth, allow('admin'), asyncRoute(async (req, res) => { const { name, duration_days, price, description, status } = req.body; await q('UPDATE membership_plans SET name=COALESCE(?,name),duration_days=COALESCE(?,duration_days),price=COALESCE(?,price),description=COALESCE(?,description),status=COALESCE(?,status) WHERE id=?', [name || null, duration_days ?? null, price ?? null, description ?? null, status || null, req.params.id]); res.json({ message: 'Plan updated' }); }));
app.get('/api/memberships', auth, asyncRoute(async (req, res) => { await q("UPDATE memberships SET status='expired' WHERE status='active' AND end_date<CURDATE()"); let sql = `SELECT ms.id,ms.member_id,u.full_name member_name,ms.plan_id,p.name plan_name,ms.start_date,ms.end_date,ms.status FROM memberships ms JOIN members m ON m.id=ms.member_id JOIN users u ON u.id=m.user_id JOIN membership_plans p ON p.id=ms.plan_id`; let params = []; if (req.user.role === 'member') { sql += ' WHERE m.user_id=?'; params.push(req.user.id); } res.json(await q(sql + ' ORDER BY ms.id DESC', params)); }));
app.post('/api/memberships', auth, allow('admin'), asyncRoute(async (req, res) => { const { member_id, plan_id, start_date } = req.body; const p = await one("SELECT duration_days FROM membership_plans WHERE id=? AND status='active'", [plan_id]); if (!p || !positiveId(member_id)) return res.status(400).json({ message: 'Choose a valid member and active plan' }); const start = start_date || new Date().toISOString().slice(0, 10); const r = await q("INSERT INTO memberships(member_id,plan_id,start_date,end_date,status) VALUES(?,?,?,DATE_ADD(?,INTERVAL ? DAY),'active')", [member_id, plan_id, start, start, p.duration_days]); res.status(201).json({ id: r.insertId, message: 'Membership created' }); }));
app.post('/api/memberships/:id/renew', auth, allow('admin'), asyncRoute(async (req, res) => { const ms = await one("SELECT member_id,plan_id,end_date FROM memberships WHERE id=?", [req.params.id]); if (!ms) return res.status(404).json({ message: 'Membership not found' }); const p = await one('SELECT duration_days FROM membership_plans WHERE id=?', [ms.plan_id]); const r = await q("INSERT INTO memberships(member_id,plan_id,start_date,end_date,status) VALUES(?,?,GREATEST(CURDATE(),DATE_ADD(?,INTERVAL 1 DAY)),DATE_ADD(GREATEST(CURDATE(),DATE_ADD(?,INTERVAL 1 DAY)),INTERVAL ? DAY),'active')", [ms.member_id, ms.plan_id, ms.end_date, ms.end_date, p.duration_days]); res.status(201).json({ id: r.insertId, message: 'Membership renewed' }); }));
app.put('/api/memberships/:id', auth, allow('admin'), asyncRoute(async (req, res) => {
    if (!positiveId(req.params.id)) return res.status(400).json({ message: 'Invalid membership ID' });
    const ms = await one('SELECT id, end_date FROM memberships WHERE id=?', [req.params.id]);
    if (!ms) return res.status(404).json({ message: 'Membership not found' });
    const status = req.body?.status === 'active' ? (ms.end_date >= new Date().toISOString().slice(0, 10) ? 'active' : 'expired') : req.body?.status;
    if (!['active', 'expired', 'cancelled', 'pending', 'inactive'].includes(status)) return res.status(400).json({ message: 'Valid status is required' });
    await q('UPDATE memberships SET status=? WHERE id=?', [status, req.params.id]);
    res.json({ message: 'Membership updated', status });
}));
app.delete('/api/memberships/:id', auth, allow('admin'), asyncRoute(async (req, res) => {
    if (!positiveId(req.params.id)) return res.status(400).json({ message: 'Invalid membership ID' });
    const r = await q("UPDATE memberships SET status='inactive' WHERE id=?", [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ message: 'Membership not found' });
    res.json({ message: 'Membership archived; historical records retained' });
}));
// US12 Plan requests — members ask for a plan, admin approves or rejects
app.get('/api/plan-requests', auth, asyncRoute(async (req, res) => {
    let sql = `SELECT pr.id, pr.member_id, mu.full_name member_name, pr.plan_id, p.name plan_name, p.price, p.duration_days,
                      pr.note, pr.status, pr.created_at, pr.reviewed_at, ru.full_name reviewed_by_name
               FROM plan_requests pr
               JOIN members m ON m.id=pr.member_id JOIN users mu ON mu.id=m.user_id
               JOIN membership_plans p ON p.id=pr.plan_id
               LEFT JOIN users ru ON ru.id=pr.reviewed_by`;
    const params = [];
    if (req.user.role === 'member') { sql += ' WHERE m.user_id=?'; params.push(req.user.id); }
    sql += " ORDER BY (pr.status='pending') DESC, pr.id DESC";
    res.json(await q(sql, params));
}));
app.post('/api/plan-requests', auth, allow('member'), asyncRoute(async (req, res) => {
    const { plan_id, note } = req.body || {};
    if (!positiveId(plan_id)) return res.status(400).json({ message: 'Choose a plan to request' });
    const plan = await one("SELECT id FROM membership_plans WHERE id=? AND status='active'", [plan_id]);
    if (!plan) return res.status(400).json({ message: 'That plan is not available' });
    const me = await one('SELECT id FROM members WHERE user_id=?', [req.user.id]);
    if (!me) return res.status(403).json({ message: 'Member profile is required' });
    const dup = await one("SELECT id FROM plan_requests WHERE member_id=? AND plan_id=? AND status='pending'", [me.id, plan_id]);
    if (dup) return res.status(409).json({ message: 'You already have a pending request for this plan' });
    const r = await q('INSERT INTO plan_requests(member_id,plan_id,note) VALUES(?,?,?)', [me.id, plan_id, note || null]);
    res.status(201).json({ id: r.insertId, message: 'Plan request sent to the admin' });
}));
app.post('/api/plan-requests/:id/approve', auth, allow('admin'), asyncRoute(async (req, res) => {
    if (!positiveId(req.params.id)) return res.status(400).json({ message: 'Invalid request ID' });
    const pr = await one('SELECT * FROM plan_requests WHERE id=?', [req.params.id]);
    if (!pr) return res.status(404).json({ message: 'Plan request not found' });
    if (pr.status !== 'pending') return res.status(409).json({ message: 'This request has already been handled' });
    const plan = await one('SELECT duration_days FROM membership_plans WHERE id=?', [pr.plan_id]);
    if (!plan) return res.status(400).json({ message: 'The requested plan no longer exists' });
    const c = await db.getConnection();
    try {
        await c.beginTransaction();
        await c.execute("INSERT INTO memberships(member_id,plan_id,start_date,end_date,status) VALUES(?,?,CURDATE(),DATE_ADD(CURDATE(),INTERVAL ? DAY),'active')", [pr.member_id, pr.plan_id, plan.duration_days]);
        await c.execute("UPDATE plan_requests SET status='approved', reviewed_by=?, reviewed_at=NOW() WHERE id=?", [req.user.id, pr.id]);
        await c.commit();
    } catch (e) { await c.rollback(); throw e; } finally { c.release(); }
    res.json({ message: 'Request approved and the membership is now active' });
}));
app.post('/api/plan-requests/:id/reject', auth, allow('admin'), asyncRoute(async (req, res) => {
    if (!positiveId(req.params.id)) return res.status(400).json({ message: 'Invalid request ID' });
    const pr = await one('SELECT id, status FROM plan_requests WHERE id=?', [req.params.id]);
    if (!pr) return res.status(404).json({ message: 'Plan request not found' });
    if (pr.status !== 'pending') return res.status(409).json({ message: 'This request has already been handled' });
    await q("UPDATE plan_requests SET status='rejected', reviewed_by=?, reviewed_at=NOW() WHERE id=?", [req.user.id, pr.id]);
    res.json({ message: 'Request rejected' });
}));
// US04 payments
app.get('/api/payments', auth, asyncRoute(async (req, res) => { let sql = 'SELECT p.*,u.full_name member_name FROM payments p JOIN members m ON m.id=p.member_id JOIN users u ON u.id=m.user_id'; let params = []; if (req.user.role === 'member') { sql += ' WHERE m.user_id=?'; params.push(req.user.id); } res.json(await q(sql + ' ORDER BY p.paid_at DESC LIMIT 300', params)); }));
app.post('/api/payments', auth, asyncRoute(async (req, res) => { const { member_id, amount, method, membership_id, reference_no } = req.body; let target = member_id; if (req.user.role === 'member') { target = await one('SELECT id FROM members WHERE user_id=?', [req.user.id]); target = target?.id; } if (!positiveId(target) || !Number.isFinite(+amount) || +amount <= 0 || !['cash', 'card', 'bank_transfer', 'online'].includes(method)) return res.status(400).json({ message: 'Valid member, positive amount and payment method are required' }); const r = await q("INSERT INTO payments(member_id,membership_id,amount,method,reference_no,status) VALUES(?,?,?,?,?,'paid')", [target, membership_id || null, +amount, method, reference_no || null]); res.status(201).json({ id: r.insertId, message: 'Payment recorded' }); }));
// US05 Attendance
app.get('/api/attendance', auth, allow('admin'), asyncRoute(async (req, res) => res.json(await q('SELECT a.*,u.full_name member_name FROM attendance a JOIN members m ON m.id=a.member_id JOIN users u ON u.id=m.user_id ORDER BY a.check_in DESC LIMIT 300'))));
app.post('/api/attendance/check-in', auth, allow('admin'), asyncRoute(async (req, res) => { const { member_id } = req.body; if (!positiveId(member_id)) return res.status(400).json({ message: 'Valid member is required' }); const active = await one("SELECT id FROM memberships WHERE member_id=? AND status='active' AND CURDATE() BETWEEN start_date AND end_date LIMIT 1", [member_id]); if (!active) return res.status(400).json({ message: 'Member does not have an active membership' }); const open = await one('SELECT id FROM attendance WHERE member_id=? AND DATE(check_in)=CURDATE() AND check_out IS NULL', [member_id]); if (open) return res.status(409).json({ message: 'Member is already checked in' }); const r = await q('INSERT INTO attendance(member_id,recorded_by) VALUES(?,?)', [member_id, req.user.id]); res.status(201).json({ id: r.insertId, message: 'Check-in recorded' }); }));
app.post('/api/attendance/:id/check-out', auth, allow('admin'), asyncRoute(async (req, res) => { const r = await q('UPDATE attendance SET check_out=NOW() WHERE id=? AND check_out IS NULL', [req.params.id]); if (!r.affectedRows) return res.status(404).json({ message: 'Open attendance record not found' }); res.json({ message: 'Check-out recorded' }); }));
// US06 Trainers and assignments
app.get('/api/trainers', auth, asyncRoute(async (req, res) => res.json(await q('SELECT t.id,t.user_id,u.full_name,u.email,u.phone,u.status,t.specialization,t.certification,t.hire_date FROM trainers t JOIN users u ON u.id=t.user_id ORDER BY u.full_name'))));
app.post('/api/trainers', auth, allow('admin'), asyncRoute(async (req, res) => { const { full_name, email, password, phone, specialization, certification } = req.body; if (!full_name || !email || !password || password.length < 8) return res.status(400).json({ message: 'Name, email and password (8+ characters) are required' }); const c = await db.getConnection(); try { await c.beginTransaction(); const hash = await bcrypt.hash(password, 12); const [u] = await c.execute("INSERT INTO users(full_name,email,password_hash,role,phone) VALUES(?,?,?,'trainer',?)", [full_name, email.toLowerCase(), hash, phone || null]); const [t] = await c.execute('INSERT INTO trainers(user_id,specialization,certification,hire_date) VALUES(?,?,?,CURDATE())', [u.insertId, specialization || null, certification || null]); await c.commit(); res.status(201).json({ id: t.insertId }); } catch (e) { await c.rollback(); throw e; } finally { c.release(); } }));
app.put('/api/trainers/:id', auth, allow('admin'), asyncRoute(async (req, res) => {
    const { full_name, email, phone, specialization, certification, status } = req.body;
    const trainer = await one('SELECT user_id FROM trainers WHERE id=?', [req.params.id]);
    if (!trainer) return res.status(404).json({ message: 'Trainer not found' });

    await q(
        'UPDATE users SET full_name=COALESCE(?,full_name),email=COALESCE(?,email),phone=COALESCE(?,phone),status=COALESCE(?,status) WHERE id=?',
        [full_name || null, email ? email.trim().toLowerCase() : null, phone ?? null, status || null, trainer.user_id]
    );
    await q(
        'UPDATE trainers SET specialization=COALESCE(?,specialization),certification=COALESCE(?,certification) WHERE id=?',
        [specialization ?? null, certification ?? null, req.params.id]
    );
    res.json({ message: 'Trainer updated successfully' });
}));

app.delete('/api/trainers/:id', auth, allow('admin'), asyncRoute(async (req, res) => {
    const trainer = await one('SELECT user_id FROM trainers WHERE id=?', [req.params.id]);
    if (!trainer) return res.status(404).json({ message: 'Trainer not found' });

    await q("UPDATE users SET status='inactive' WHERE id=?", [trainer.user_id]);
    res.json({ message: 'Trainer archived; historical records retained' });
}));

app.post('/api/trainer-assignments', auth, allow('admin'), asyncRoute(async (req, res) => {
    const { trainer_id, member_id } = req.body;
    if (!trainer_id || !member_id) return res.status(400).json({ message: 'Trainer ID and member ID are required' });
    const t = await one('SELECT t.id, u.full_name name FROM trainers t JOIN users u ON u.id=t.user_id WHERE t.id=?', [trainer_id]);
    if (!t) return res.status(400).json({ message: 'Trainer not found' });
    const m = await one('SELECT id FROM members WHERE id=?', [member_id]);
    if (!m) return res.status(400).json({ message: 'Member not found' });
    const dup = await one('SELECT id FROM trainer_assignments WHERE trainer_id=? AND member_id=?', [trainer_id, member_id]);
    if (dup) return res.status(409).json({ message: 'This trainer is already assigned to this member' });
    const count = await one('SELECT COUNT(*) count FROM trainer_assignments WHERE trainer_id=?', [trainer_id]);
    if (+count.count >= 2) return res.status(409).json({ message: `Trainer limit reached — ${t.name} already has 2 members assigned (maximum 2 per trainer)` });
    await q('INSERT INTO trainer_assignments(trainer_id,member_id) VALUES(?,?)', [trainer_id, member_id]);
    res.status(201).json({ message: 'Trainer assigned to member' });
}));
app.get('/api/trainer-assignments', auth, asyncRoute(async (req, res) => { let sql = 'SELECT ta.id,t.id trainer_id,tu.full_name trainer_name,m.id member_id,mu.full_name member_name FROM trainer_assignments ta JOIN trainers t ON t.id=ta.trainer_id JOIN users tu ON tu.id=t.user_id JOIN members m ON m.id=ta.member_id JOIN users mu ON mu.id=m.user_id'; let p = []; if (req.user.role === 'trainer') { sql += ' WHERE tu.id=?'; p.push(req.user.id); } if (req.user.role === 'member') { sql += ' WHERE mu.id=?'; p.push(req.user.id); } res.json(await q(sql, p)); }));
// US07/08 workouts and progress
app.get('/api/workouts', auth, asyncRoute(async (req, res) => { let sql = 'SELECT wa.id assignment_id,wp.id,wp.title,wp.description,wp.difficulty,wa.member_id,mu.full_name member_name,tu.full_name trainer_name,wa.target_date,wa.assigned_at FROM workout_plans wp JOIN trainers t ON t.id=wp.trainer_id JOIN users tu ON tu.id=t.user_id LEFT JOIN workout_assignments wa ON wa.workout_plan_id=wp.id LEFT JOIN members m ON m.id=wa.member_id LEFT JOIN users mu ON mu.id=m.user_id'; let p = []; if (req.user.role === 'member') { sql += ' WHERE mu.id=?'; p.push(req.user.id); } if (req.user.role === 'trainer') { sql += ' WHERE tu.id=?'; p.push(req.user.id); } res.json(await q(sql + ' ORDER BY wp.created_at DESC', p)); }));
app.post('/api/workouts', auth, allow('trainer', 'admin'), asyncRoute(async (req, res) => { const { title, description, difficulty, member_id, target_date } = req.body; let trainer = await one('SELECT id FROM trainers WHERE user_id=?', [req.user.id]); if (req.user.role === 'admin' && req.body.trainer_id) trainer = { id: req.body.trainer_id }; if (!trainer) return res.status(400).json({ message: 'Trainer profile is required' }); if (!title) return res.status(400).json({ message: 'Workout title is required' }); const r = await q('INSERT INTO workout_plans(trainer_id,title,description,difficulty) VALUES(?,?,?,?)', [trainer.id, title, description || null, difficulty || 'beginner']); if (member_id) await q('INSERT INTO workout_assignments(workout_plan_id,member_id,target_date) VALUES(?,?,?)', [r.insertId, member_id, target_date || null]); res.status(201).json({ id: r.insertId }); }));
app.post('/api/workouts/:id/assign', auth, allow('trainer', 'admin'), asyncRoute(async (req, res) => { const { member_id, target_date } = req.body; const wp = await one('SELECT trainer_id FROM workout_plans WHERE id=?', [req.params.id]); if (!wp) return res.status(404).json({ message: 'Workout plan not found' }); if (req.user.role === 'trainer') { const t = await one('SELECT id FROM trainers WHERE user_id=?', [req.user.id]); if (!t || t.id !== wp.trainer_id) return res.status(403).json({ message: 'You can only assign your own workout plans' }); } await q('INSERT INTO workout_assignments(workout_plan_id,member_id,target_date) VALUES(?,?,?)', [req.params.id, member_id, target_date || null]); res.status(201).json({ message: 'Workout assigned' }); }));
app.delete('/api/workouts/:id', auth, allow('admin'), asyncRoute(async (req, res) => {
    const wp = await one('SELECT id, title FROM workout_plans WHERE id=?', [req.params.id]);
    if (!wp) return res.status(404).json({ message: 'Workout plan not found' });
    const c = await db.getConnection();
    try {
        await c.beginTransaction();
        await c.execute('DELETE FROM workout_assignments WHERE workout_plan_id=?', [wp.id]);
        await c.execute('DELETE FROM workout_plans WHERE id=?', [wp.id]);
        await c.commit();
    } catch (e) {
        await c.rollback();
        throw e;
    } finally {
        c.release();
    }
    res.json({ message: `Workout plan "${wp.title}" removed` });
}));
app.get('/api/progress', auth, asyncRoute(async (req, res) => { let sql = 'SELECT fp.*,u.full_name member_name FROM fitness_progress fp JOIN members m ON m.id=fp.member_id JOIN users u ON u.id=m.user_id'; let p = []; if (req.user.role === 'member') { sql += ' WHERE m.user_id=?'; p.push(req.user.id); } res.json(await q(sql + ' ORDER BY recorded_on DESC', p)); }));
app.post('/api/progress', auth, asyncRoute(async (req, res) => { const { member_id, weight_kg, body_fat_percent, notes, recorded_on } = req.body; let target = member_id; if (req.user.role === 'member') { target = await one('SELECT id FROM members WHERE user_id=?', [req.user.id]); target = target?.id; } if (!positiveId(target)) return res.status(400).json({ message: 'Member is required' }); const r = await q('INSERT INTO fitness_progress(member_id,recorded_on,weight_kg,body_fat_percent,notes,recorded_by) VALUES(?,COALESCE(?,CURDATE()),?,?,?,?)', [target, recorded_on || null, weight_kg || null, body_fat_percent || null, notes || null, req.user.id]); res.status(201).json({ id: r.insertId }); }));
// US09 equipment and maintenance
app.get('/api/equipment', auth, allow('admin'), asyncRoute(async (req, res) => res.json(await q('SELECT * FROM equipment ORDER BY id DESC'))));
app.post('/api/equipment', auth, allow('admin'), asyncRoute(async (req, res) => { const { name, category, purchase_date, condition_status, location } = req.body; if (!name) return res.status(400).json({ message: 'Equipment name is required' }); const r = await q('INSERT INTO equipment(name,category,purchase_date,condition_status,location) VALUES(?,?,?,?,?)', [name, category || null, purchase_date || null, condition_status || 'good', location || null]); res.status(201).json({ id: r.insertId }); }));
app.delete('/api/equipment/:id', auth, allow('admin'), asyncRoute(async (req, res) => {
    const result = await q(
        "UPDATE equipment SET status='inactive' WHERE id=?",
        [req.params.id]
    );

    if (!result.affectedRows)
        return res.status(404).json({ message: 'Equipment not found' });

    res.json({ message: 'Equipment archived; historical records retained' });
}));
app.put('/api/equipment/:id', auth, allow('admin'), asyncRoute(async (req, res) => { const { name, category, condition_status, location, status } = req.body; await q('UPDATE equipment SET name=COALESCE(?,name),category=COALESCE(?,category),condition_status=COALESCE(?,condition_status),location=COALESCE(?,location),status=COALESCE(?,status) WHERE id=?', [name || null, category || null, condition_status || null, location || null, status || null, req.params.id]); res.json({ message: 'Equipment updated' }); }));
app.get('/api/maintenance', auth, allow('admin'), asyncRoute(async (req, res) => res.json(await q('SELECT mt.*,e.name equipment_name FROM maintenance mt JOIN equipment e ON e.id=mt.equipment_id ORDER BY mt.maintenance_date DESC'))));
app.post('/api/maintenance', auth, allow('admin'), asyncRoute(async (req, res) => { const { equipment_id, description, maintenance_date, cost, status } = req.body; if (!equipment_id || !description || !maintenance_date) return res.status(400).json({ message: 'Equipment, description and maintenance date are required' }); const r = await q('INSERT INTO maintenance(equipment_id,description,maintenance_date,cost,status) VALUES(?,?,?,?,?)', [equipment_id, description, maintenance_date, cost || 0, status || 'scheduled']); if (status === 'completed') await q("UPDATE equipment SET condition_status='good' WHERE id=?", [equipment_id]); else await q("UPDATE equipment SET condition_status='needs_repair' WHERE id=?", [equipment_id]); res.status(201).json({ id: r.insertId }); }));
// US10 Reports
app.get('/api/reports', auth, allow('admin'), asyncRoute(async (req, res) => {
    const [membership, payments, attendance, monthly] = await Promise.all([
        q('SELECT status,COUNT(*) count FROM memberships GROUP BY status'), q("SELECT status,COUNT(*) transactions,COALESCE(SUM(amount),0) total FROM payments GROUP BY status"), q('SELECT DATE(check_in) day,COUNT(*) visits FROM attendance WHERE check_in>=DATE_SUB(CURDATE(),INTERVAL 30 DAY) GROUP BY DATE(check_in) ORDER BY day'), q("SELECT DATE_FORMAT(paid_at,'%Y-%m') month,COALESCE(SUM(amount),0) revenue FROM payments WHERE status='paid' AND paid_at>=DATE_SUB(CURDATE(),INTERVAL 6 MONTH) GROUP BY DATE_FORMAT(paid_at,'%Y-%m') ORDER BY month")]); res.json({ memberships: membership, payments, attendance, monthlyRevenue: monthly });
}));
app.use((req, res) => res.status(404).json({ message: 'API endpoint not found' }));
app.use((err, req, res, next) => { console.error(err); if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'A record with this email or unique assignment already exists' }); if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'The selected related record does not exist' }); res.status(500).json({ message: process.env.NODE_ENV === 'production' ? 'An unexpected server error occurred' : err.message }); });
const port = Number(process.env.PORT || 4000); app.listen(port, () => console.log(`GymFlow API listening on http://localhost:${port}`));

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { AuthSession } from '../auth';
import { apiRequest } from '../api';
import './SchedulingPage.css';
import OperationsSchedulePage from './OperationsSchedulePage';
import ScheduleAudit from './ScheduleAudit';

type Shift = 'MORNING' | 'AFTERNOON' | 'EVENING';
type Area = { id: string; code: string; name: string; isActive: boolean };
type Branch = { id: string; code: string; name: string; isActive: boolean; siteKind?: 'COUNTER' | 'STORE' | 'UNCLASSIFIED' };
type Plan = { id: string; branchId: string; businessDate: string; shift: Shift; status: string; branch: { name: string; siteKind: string } };
type Staff = { id: string; displayName: string; role: string; workKind: string; branchId?: string | null };
type Availability = { id: string; userId: string; businessDate: string; shift: Shift; available: boolean; user: { displayName: string } };
type Assignment = { id: string; userId: string; branchId: string; businessDate: string; shift: Shift;
    status: string; version: number; user: { displayName: string }; branch: { name: string; code: string } };
const SHIFTS: Shift[] = ['MORNING', 'AFTERNOON', 'EVENING'];
const SHIFT_NAMES: Record<Shift, string> = { MORNING: 'Ca sáng', AFTERNOON: 'Ca chiều', EVENING: 'Ca tối' };
const formatDay = (day: Date) => `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
function monday(day: Date): string {
    const base = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    base.setDate(base.getDate() - ((base.getDay() + 6) % 7));
    return formatDay(base);
}
function offsetDay(day: string, offset: number): string {
    const [year, month, date] = day.split('-').map(Number);
    const local = new Date(year, month - 1, date);
    local.setDate(local.getDate() + offset);
    return formatDay(local);
}
function asDay(value: string) { return value.slice(0, 10); }

export default function SchedulingPage({ session }: { session: AuthSession }) {
    const [view, setView] = useState<'sales'|'operations'>('sales');
    if (session.user.role === 'STAFF' && session.user.workKind === 'KITCHEN_DELIVERY') return <OperationsSchedulePage session={session}/>;
    const chain = session.user.role === 'ADMIN' || session.user.workKind === 'GENERAL_MANAGER';
    return <>{chain && <div className="wh-schedule-toolbar wh-schedule-panel"><button type="button" aria-pressed={view==='sales'} onClick={()=>setView('sales')}>Lịch bán hàng</button><button type="button" aria-pressed={view==='operations'} onClick={()=>setView('operations')}>Lịch vận hành</button></div>}{chain && view==='operations' ? <OperationsSchedulePage session={session}/> : <SalesSchedulingPage session={session}/>}</>;
}
function SalesSchedulingPage({ session }: { session: AuthSession }) {
    const manager = session.user.role !== 'STAFF';
    const [week, setWeek] = useState(() => monday(new Date()));
    const [businessToday, setBusinessToday] = useState(() => new Date(Date.now()+7*3600000).toISOString().slice(0,10));
    useEffect(() => { const timer = window.setInterval(() => setBusinessToday(new Date(Date.now()+7*3600000).toISOString().slice(0,10)), 30_000); return () => window.clearInterval(timer); }, []);
    const [areas, setAreas] = useState<Area[]>([]);
    const [areaId, setAreaId] = useState('');
    const [branches, setBranches] = useState<Branch[]>([]);
    const [employees, setEmployees] = useState<Staff[]>([]);
    const [availability, setAvailability] = useState<Availability[]>([]);
    const [plans, setPlans] = useState<Plan[]>([]);
    const [amend,setAmend] = useState<Assignment|null>(null);
    const [replacement,setReplacement] = useState('');
    const [amendReason,setAmendReason] = useState('');
    const [moveTargets,setMoveTargets] = useState<Record<string,string>>({});
    const [loading,setLoading] = useState(false);
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [day, setDay] = useState(() => formatDay(new Date()));
    const [shift, setShift] = useState<Shift>('MORNING');
    const [employeeId, setEmployeeId] = useState('');
    const [branchId, setBranchId] = useState('');
    const [registration, setRegistration] = useState<{ open: boolean; weekStart: string; weekEnd: string } | null>(null);
    const [weeklySlots, setWeeklySlots] = useState<string[]>([]);
    const [weeklyLoaded, setWeeklyLoaded] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);

    useEffect(() => {
        let active = true;
        void apiRequest<{ items: Area[] }>(session, '/areas').then(result => {
            if (!active) return;
            setAreas(result.items);
            setAreaId(previous => result.items.some(area => area.id === previous) ? previous : result.items[0]?.id ?? '');
        }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được khu vực.'); });
        return () => { active = false; };
    }, [session]);

    const refresh = useCallback(() => setRevision(value => value + 1), []);
    useEffect(() => {
        if (!areaId) return;
        let active = true;
        void Promise.resolve().then(() => {
        if (!active) return;
        setLoading(true); setBranches([]); setEmployees([]); setAvailability([]); setAssignments([]); setPlans([]); setMoveTargets({}); setAmend(null); setReplacement(''); setAmendReason('');
        const from = week, to = offsetDay(week, 6);
        const query = new URLSearchParams({ from, to, areaId }).toString();
        const requests = [
            apiRequest<{ items: Branch[] }>(session, `/areas/${areaId}/branches`),
            manager ? apiRequest<{ items: Staff[] }>(session, `/areas/${areaId}/users`) : Promise.resolve({ items: [] as Staff[] }),
            apiRequest<{ items: Availability[] }>(session, `/scheduling/availability?${query}`),
            apiRequest<{ items: Assignment[] }>(session, `/scheduling/assignments?${query}`),
            manager ? apiRequest<{ items: Plan[] }>(session, `/scheduling/plans?${new URLSearchParams({weekStart:week,areaId})}`) : Promise.resolve({items:[] as Plan[]}),
        ] as const;
        void Promise.all(requests).then(([b, u, a, s, p]) => {
            if (!active) return;
            setBranches(b.items); setEmployees(u.items); setAvailability(a.items); setAssignments(s.items); setPlans(p.items);
            setBranchId(previous => b.items.some(item => item.id === previous && item.isActive && ['COUNTER','STORE'].includes(item.siteKind??'')) ? previous : b.items.find(b=>b.isActive && ['COUNTER','STORE'].includes(b.siteKind??''))?.id ?? '');
            setEmployeeId(previous => u.items.some(item => item.id === previous) ? previous : u.items.find(x => x.role === 'STAFF' && ['SALES','STORE'].includes(x.workKind))?.id ?? '');
        }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Không thể tải lịch.'); }).finally(()=>{if(active)setLoading(false);});
        });
        return () => { active = false; };
    }, [session, areaId, week, revision, manager]);

    useEffect(() => {
        if (manager) return;
        let active = true;
        void (async () => {
            await Promise.resolve();
            if (!active) return;
            setWeeklyLoaded(false);
            try {
                const { data } = await apiRequest<{ data: { open: boolean; weekStart: string; weekEnd: string } }>(session, '/scheduling/registration-window');
                const { items } = await apiRequest<{ items: Availability[] }>(session, `/scheduling/availability?${new URLSearchParams({ from: data.weekStart, to: data.weekEnd })}`);
                if (!active) return;
                setRegistration(data);
                setWeeklySlots(items.filter(item => item.available).map(item => `${asDay(item.businessDate)}:${item.shift}`));
                setWeeklyLoaded(true);
            } catch (reason) { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được đợt đăng ký.'); }
        })();
        return () => { active = false; };
    }, [session, manager, revision]);

    async function sendAvailability(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); if (busy || !registration?.open || weeklySlots.length < 4 || !weeklyLoaded) return;
        setBusy(true); setError(''); setMessage('');
        try {
            await apiRequest(session, '/scheduling/availability/week', { method: 'POST', body: { weekStart: registration.weekStart, slots: weeklySlots.map(slot => ({ businessDate: slot.slice(0, 10), shift: slot.slice(11) })) } });
            setMessage('Đã ghi nhận đăng ký lịch rảnh tuần tiếp theo.'); setWeek(registration.weekStart); refresh();
        } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể lưu lịch rảnh.'); }
        finally { setBusy(false); }
    }
    async function assign(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); if (busy || !employeeId || !branchId) return;
        setBusy(true); setError(''); setMessage('');
        try {
            await apiRequest(session, '/scheduling/assignments', { method: 'POST', body: {
                userId: employeeId, branchId, businessDate: day, shift,
            } });
            setMessage('Đã lưu phân công nháp.'); setWeek(monday(new Date(`${day}T12:00:00`))); refresh();
        } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể phân công.'); }
        finally { setBusy(false); }
    }
    async function changeAssignment(item: Assignment, status: 'CANCELLED' | 'DRAFT', target?: string) {
        if (busy) return;
        const label = status === 'CANCELLED' ? 'hủy' : target ? 'chuyển hoặc khôi phục' : 'khôi phục';
        if (!window.confirm(`Xác nhận ${label} ca ${SHIFT_NAMES[item.shift]} của ${item.user.displayName} ngày ${asDay(item.businessDate)}?`)) return;
        setBusy(true); setError(''); setMessage('');
        try {
            await apiRequest(session, `/scheduling/assignments/${item.id}`, { method: 'PATCH', body: { status, expectedVersion: item.version, ...(target ? {branchId:target}: {}) } });
            setMessage('Đã cập nhật phân công.'); refresh();
        } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể cập nhật phân công.'); }
        finally { setBusy(false); }
    }

    const selectedBranch = branches.find(b => b.id === branchId);
    const validEmployees = employees.filter(item => item.role === 'STAFF' && (selectedBranch?.siteKind === 'COUNTER' ? item.workKind === 'SALES' : selectedBranch?.siteKind === 'STORE' && item.workKind === 'STORE' && item.branchId === branchId) && availability.some(a => a.userId === item.id && a.available && asDay(a.businessDate) === day && a.shift === shift) && !assignments.some(a => a.userId === item.id && asDay(a.businessDate) === day && a.shift === shift && a.status !== 'CANCELLED'));
    const plan = plans.find(p=>p.branchId===branchId && asDay(p.businessDate)===day && p.shift===shift);
    async function planSlot(open: boolean, target = {branchId, businessDate: day, shift}) {
        if (busy || !target.branchId) return;
        setBusy(true); setError(''); setMessage('');
        try { await apiRequest(session, '/scheduling/plans', {method:'POST', body:{...target,open}}); setMessage(open?'Đã mở ca nháp.':'Đã đóng ca nháp.'); refresh(); }
        catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể lưu ca hoạt động.'); }
        finally { setBusy(false); }
    }
    async function publish() {
        if (busy || !areaId || !window.confirm('Công bố toàn bộ ca nháp trong tuần của khu vực này? Lịch chính thức chỉ được thay người cho ca tương lai đủ điều kiện.')) return;
        setBusy(true); setError(''); setMessage('');
        try { await apiRequest(session,'/scheduling/publish',{method:'POST',body:{areaId,weekStart:week}}); setMessage('Đã công bố lịch chính thức.'); refresh(); }
        catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể công bố.'); }
        finally { setBusy(false); }
    }
    const future = (item:Assignment) => asDay(item.businessDate) > businessToday;
    const amendCandidates = amend ? employees.filter(u => u.id!==amend.userId && u.role==='STAFF' &&
        (branches.find(b=>b.id===amend.branchId)?.siteKind==='COUNTER'?u.workKind==='SALES':u.workKind==='STORE'&&u.branchId===amend.branchId) &&
        availability.some(a=>a.userId===u.id&&a.available&&asDay(a.businessDate)===asDay(amend.businessDate)&&a.shift===amend.shift) &&
        !assignments.some(a=>a.userId===u.id&&asDay(a.businessDate)===asDay(amend.businessDate)&&a.shift===amend.shift)) : [];
    async function submitAmend(event:FormEvent<HTMLFormElement>) {
        event.preventDefault(); if(busy||loading||!amend||!amendCandidates.some(u=>u.id===replacement)||amendReason.trim().length<8)return;
        if(!window.confirm('Xác nhận thay nhân viên trong lịch chính thức? Lịch sử sẽ được lưu.'))return;
        setBusy(true);setError('');setMessage('');
        try {await apiRequest(session,`/scheduling/assignments/${amend.id}/amend`,{method:'POST',body:{expectedVersion:amend.version,replacementUserId:replacement,reason:amendReason}});setAmend(null);setMessage('Đã thay nhân viên và lưu lịch sử.');refresh();}
        catch(e){setError(e instanceof Error?e.message:'Không thể xác nhận thay ca.');}finally{setBusy(false);}
    }
    const targetPlans = (item: Assignment) => plans.filter(p=>p.status==='DRAFT'&&p.shift===item.shift&&asDay(p.businessDate)===asDay(item.businessDate)&&p.branchId!==item.branchId);
    const dayInViewedWeek = day >= week && day <= offsetDay(week, 6);
    const occupied = assignments.filter(item => item.branchId === branchId && asDay(item.businessDate) === day && item.shift === shift && item.status !== 'CANCELLED').length;
    const availableShifts = availability.filter(item => item.available);
    const weekCounts = employees.filter(u=>u.role==='STAFF' && ['SALES','STORE'].includes(u.workKind)).map(u=>({name:u.displayName,count:availableShifts.filter(a=>a.userId===u.id).length}));
    return <section className="wh-scheduling">
        <div className="wh-heading">
            <div><p className="wh-eyebrow">WAVEHOUSE / NHÂN SỰ</p><h2>Lịch làm việc theo khu vực</h2></div>
            <button type="button" onClick={refresh} disabled={busy}>Tải lịch mới nhất</button>
        </div>
        <p className="wh-intro">Mở ca hoạt động, xếp nhân viên đã đăng ký rảnh, sau đó công bố lịch tuần. Chỉ lịch chính thức mới cấp quyền tác nghiệp theo ca.</p>
        {error && <p className="wh-schedule-error" role="alert">{error} Nếu không rõ kết quả thao tác, tải lại lịch trước khi gửi lần nữa.</p>}
        {message && <p className="wh-schedule-success" role="status">{message}</p>}
        {!areas.length && <p className="wh-schedule-warning">Chưa có khu vực được phân công. Quản trị viên cần tạo khu vực, gán quầy và nhân viên trước khi lập lịch.</p>}
        <div className="wh-schedule-panel wh-schedule-toolbar">
            <label> Khu vực
                <select value={areaId} onChange={event => setAreaId(event.target.value)} disabled={!areas.length || busy}>
                    {areas.map(item => <option key={item.id} value={item.id}>{item.name} ({item.code})</option>)}
                </select>
            </label>
            <div className="wh-schedule-week">
                <button type="button" disabled={busy} onClick={() => {const next=offsetDay(week,-7);setWeek(next);setDay(next);setEmployeeId('');}}>Tuần trước</button>
                <strong>{week} → {offsetDay(week, 6)}</strong>
                <button type="button" disabled={busy} onClick={() => {const next=offsetDay(week,7);setWeek(next);setDay(next);setEmployeeId('');}}>Tuần sau</button>
            </div>
        </div>
        {areaId && <div className="wh-schedule-grid">
            {manager ? <form className="wh-schedule-panel" onSubmit={assign}>
                <h3>Lập ca nháp và phân công</h3>
                <label>Ngày làm việc<input type="date" required min={week} max={offsetDay(week,6)} value={day} onChange={event => setDay(event.target.value)} /></label>
                <label>Ca
                    <select value={shift} onChange={event => setShift(event.target.value as Shift)}>
                        {SHIFTS.map(value => <option key={value} value={value}>{SHIFT_NAMES[value]}</option>)}
                    </select>
                </label>
                <>
                    <label>Nhân viên bán hàng
                        <select value={employeeId} required onChange={event => setEmployeeId(event.target.value)}>
                            <option value="">Chọn nhân viên</option>
                            {validEmployees.map(item => <option key={item.id} value={item.id}>{item.displayName}</option>)}
                        </select>
                    </label>
                    <label>Quầy
                        <select value={branchId} required onChange={event => {setBranchId(event.target.value);setEmployeeId('');}}>
                            <option value="">Chọn quầy</option>
                            {branches.filter(x => x.isActive && (x.siteKind==='COUNTER'||x.siteKind==='STORE')).map(item => <option key={item.id} value={item.id}>{item.name} ({item.siteKind==='COUNTER'?'Quầy mang đi':'Cửa hàng'})</option>)}
                        </select>
                    </label>
                    <p className="wh-schedule-hint">Mỗi quầy mang đi có 1–3 người/ca. Cửa hàng chỉ nhận nhân viên được gán cố định. Mở ca nháp trước khi phân công.</p>
                    <p>{dayInViewedWeek ? `Đã xếp: ${occupied}${selectedBranch?.siteKind==='COUNTER'?'/3':''} người` : "Ngày đã chọn không nằm trong tuần đang xem; máy chủ sẽ kiểm tra giới hạn."}</p>
                </>
                <p>Trạng thái ca: {plan?.status==='DRAFT'?'Đang lập nháp':plan?.status==='PUBLISHED'?'Đã công bố':'Chưa mở'}</p>
                <button type="button" disabled={busy || loading || !dayInViewedWeek || !selectedBranch || !['COUNTER','STORE'].includes(selectedBranch.siteKind??'') || plan?.status==='DRAFT'||plan?.status==='PUBLISHED'} onClick={()=>void planSlot(true)}>Mở ca hoạt động</button>
                <button type="submit" className="wh-primary" disabled={busy || loading || !dayInViewedWeek || !validEmployees.some(e=>e.id===employeeId) || plan?.status!=='DRAFT' || (selectedBranch?.siteKind==='COUNTER' && occupied>=3)}>{busy ? 'Đang lưu…' : 'Lưu phân công nháp'}</button>
            </form> : <form className="wh-schedule-panel" onSubmit={sendAvailability}>
                <h3>Đăng ký lịch rảnh tuần tiếp theo</h3>
                {registration && <p>{registration.weekStart} – {registration.weekEnd}</p>}
                <p className="wh-schedule-hint">Đăng ký thứ 5, tối thiểu 4 buổi. Đây là lịch rảnh, chưa phải phân công chính thức.</p>
                {registration && !registration.open && <p className="wh-schedule-warning">Hiện chưa mở đăng ký.</p>}
                {registration && <div className="wh-week-slots">{Array.from({ length: 7 }, (_, index) => offsetDay(registration.weekStart, index)).map(date => <fieldset key={date}><legend>{date}</legend>{SHIFTS.map(value => {
                    const key = `${date}:${value}`;
                    return <label key={key}><input type="checkbox" checked={weeklySlots.includes(key)} disabled={!registration.open || !weeklyLoaded || busy} onChange={event => setWeeklySlots(previous => event.target.checked ? [...previous, key] : previous.filter(item => item !== key))}/>{SHIFT_NAMES[value]}</label>;
                })}</fieldset>)}</div>}
                <p>Đã chọn {weeklySlots.length}/4 buổi tối thiểu</p>
                <button type="submit" className="wh-primary" disabled={busy || !registration?.open || !weeklyLoaded || weeklySlots.length < 4}>{busy ? 'Đang lưu…' : 'Gửi đăng ký tuần'}</button>
            </form>}
            <section className="wh-schedule-panel">
                <h3>Đăng ký rảnh trong tuần</h3>
                {manager && weekCounts.map((u,i)=><p key={i}>{u.name}: {u.count}/4 buổi {u.count<4?'— chưa đủ':''}</p>)}
                {!availableShifts.length ? <p className="wh-schedule-hint">Chưa có dữ liệu đăng ký trong tuần.</p> :
                    <ul className="wh-schedule-availability">{availableShifts.map(item => <li key={item.id}>
                        <span>{asDay(item.businessDate)} · {SHIFT_NAMES[item.shift]}</span><strong>{item.user.displayName}</strong>
                    </li>)}</ul>}
            </section>
        </div>}
        {manager && areaId && <section className="wh-schedule-panel"><h3>Ca hoạt động trong tuần</h3>
            <p>Chỉ ca được mở mới cần bố trí nhân viên. Các ca chưa đủ người sẽ chặn công bố.</p>
            <div className="wh-schedule-scroll"><table><thead><tr><th>Điểm bán</th><th>Ngày</th><th>Ca</th><th>Nhân sự</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{plans.filter(p=>p.status!=='CANCELLED').map(p=>{
                const count=assignments.filter(a=>a.branchId===p.branchId&&asDay(a.businessDate)===asDay(p.businessDate)&&a.shift===p.shift&&a.status!=='CANCELLED').length;
                return <tr key={p.id}><td>{p.branch.name}</td><td>{asDay(p.businessDate)}</td><td>{SHIFT_NAMES[p.shift]}</td><td>{count}{p.branch.siteKind==='COUNTER'?'/3':''}{count===0?' — thiếu người':''}</td><td>{p.status==='PUBLISHED'?'Đã công bố':'Nháp'}</td><td>{p.status==='DRAFT'&&<button type="button" disabled={busy||count>0} onClick={()=>void planSlot(false,{branchId:p.branchId,businessDate:asDay(p.businessDate),shift:p.shift})}>Đóng ca</button>}</td></tr>;
            })}</tbody></table></div>
            <button type="button" className="wh-primary" disabled={busy||loading||!plans.some(p=>p.status==='DRAFT')} onClick={()=>void publish()}>Công bố lịch tuần của khu vực</button>
        </section>}
        <section className="wh-schedule-panel">
            <h3>Phân công trong tuần</h3>
            <div className="wh-schedule-scroll"><table>
                <thead><tr><th>Ngày</th><th>Ca</th><th>Nhân viên</th><th>Quầy</th><th>Trạng thái</th>{manager && <th>Thao tác</th>}</tr></thead>
                <tbody>{assignments.map(item => <tr key={item.id}>
                    <td>{asDay(item.businessDate)}</td><td>{SHIFT_NAMES[item.shift]}</td><td>{item.user.displayName}</td>
                    <td>{item.branch.name}</td><td>{item.status === 'SCHEDULED' ? 'Chính thức' : item.status==='DRAFT'?'Nháp':'Đã hủy'}</td>
                    {manager && <td><ScheduleAudit key={`${item.id}/${item.version}`} session={session} id={item.id}/>{item.status==='SCHEDULED'?(future(item)?<button type="button" disabled={busy||loading} onClick={()=>{setAmend(item);setReplacement('');setAmendReason('');}}>Thay nhân viên</button>:'Chỉ đọc'):<><button type="button" disabled={busy||loading} onClick={() => void changeAssignment(item, item.status === 'DRAFT' ? 'CANCELLED' : 'DRAFT')}>{item.status === 'DRAFT' ? 'Hủy nháp' : 'Khôi phục nháp'}</button>{targetPlans(item).length>0&&<><select aria-label="Điểm bán đích" value={moveTargets[item.id]??''} onChange={e=>setMoveTargets(prev=>({...prev,[item.id]:e.target.value}))}><option value="">Chọn ca đích</option>{targetPlans(item).map(p=><option key={p.id} value={p.branchId}>{p.branch.name}</option>)}</select><button type="button" disabled={busy||loading||!moveTargets[item.id]} onClick={()=>void changeAssignment(item,'DRAFT',moveTargets[item.id])}>Chuyển ca nháp</button></>}</>}</td>}
                </tr>)}{!assignments.length && <tr><td colSpan={manager ? 6 : 5}>Chưa có phân công cho tuần này.</td></tr>}</tbody>
            </table></div>
        </section>
        {amend&&<form className="wh-schedule-panel wh-amend-form" onSubmit={submitAmend}>
            <h3>Thay nhân viên — {amend.branch.name}</h3>
            <p>{amend.user.displayName} · {asDay(amend.businessDate)} · {SHIFT_NAMES[amend.shift]}</p>
            <label>Nhân viên thay thế<select required value={replacement} disabled={busy||loading} onChange={e=>setReplacement(e.target.value)}><option value="">Chọn người đã đăng ký rảnh</option>{amendCandidates.map(u=><option key={u.id} value={u.id}>{u.displayName}</option>)}</select></label>
            <label>Lý do điều chỉnh<textarea required minLength={8} maxLength={500} disabled={busy||loading} value={amendReason} onChange={e=>setAmendReason(e.target.value)}/></label>
            <button type="submit" className="wh-primary" disabled={busy||loading||!replacement||amendReason.trim().length<8}>Xác nhận thay ca</button>
            <button type="button" disabled={busy} onClick={()=>setAmend(null)}>Đóng</button>
        </form>}
    </section>;
}

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { AuthSession } from '../auth';
import { apiRequest } from '../api';
import './SchedulingPage.css';

type Shift = 'MORNING' | 'AFTERNOON' | 'EVENING';
type Area = { id: string; code: string; name: string; isActive: boolean };
type Branch = { id: string; code: string; name: string; isActive: boolean };
type Staff = { id: string; displayName: string; role: string; workKind: string };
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
    const manager = session.user.role !== 'STAFF';
    const [week, setWeek] = useState(() => monday(new Date()));
    const [areas, setAreas] = useState<Area[]>([]);
    const [areaId, setAreaId] = useState('');
    const [branches, setBranches] = useState<Branch[]>([]);
    const [employees, setEmployees] = useState<Staff[]>([]);
    const [availability, setAvailability] = useState<Availability[]>([]);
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
        const from = week, to = offsetDay(week, 6);
        const query = new URLSearchParams({ from, to, areaId }).toString();
        const requests = [
            apiRequest<{ items: Branch[] }>(session, `/areas/${areaId}/branches`),
            manager ? apiRequest<{ items: Staff[] }>(session, `/areas/${areaId}/users`) : Promise.resolve({ items: [] as Staff[] }),
            apiRequest<{ items: Availability[] }>(session, `/scheduling/availability?${query}`),
            apiRequest<{ items: Assignment[] }>(session, `/scheduling/assignments?${query}`),
        ] as const;
        void Promise.all(requests).then(([b, u, a, s]) => {
            if (!active) return;
            setBranches(b.items); setEmployees(u.items); setAvailability(a.items); setAssignments(s.items);
            setBranchId(previous => b.items.some(item => item.id === previous) ? previous : b.items[0]?.id ?? '');
            setEmployeeId(previous => u.items.some(item => item.id === previous) ? previous : u.items.find(x => x.role === 'STAFF' && ['SALES','STORE'].includes(x.workKind))?.id ?? '');
        }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Không thể tải lịch.'); });
        return () => { active = false; };
    }, [session, areaId, week, revision, manager]);

    useEffect(() => {
        if (manager) return;
        let active = true;
        setWeeklyLoaded(false);
        void (async () => {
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
            setMessage('Đã phân công nhân viên.'); setWeek(monday(new Date(`${day}T12:00:00`))); refresh();
        } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể phân công.'); }
        finally { setBusy(false); }
    }
    async function changeAssignment(item: Assignment, status: 'CANCELLED' | 'SCHEDULED') {
        if (busy) return;
        const label = status === 'CANCELLED' ? 'hủy' : 'khôi phục';
        if (!window.confirm(`Xác nhận ${label} ca ${SHIFT_NAMES[item.shift]} của ${item.user.displayName} ngày ${asDay(item.businessDate)}?`)) return;
        setBusy(true); setError(''); setMessage('');
        try {
            await apiRequest(session, `/scheduling/assignments/${item.id}`, { method: 'PATCH', body: { status, expectedVersion: item.version } });
            setMessage('Đã cập nhật phân công.'); refresh();
        } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể cập nhật phân công.'); }
        finally { setBusy(false); }
    }

    const validEmployees = employees.filter(item => item.role === 'STAFF' && ['SALES','STORE'].includes(item.workKind));
    const dayInViewedWeek = day >= week && day <= offsetDay(week, 6);
    const occupied = assignments.filter(item => item.branchId === branchId && asDay(item.businessDate) === day && item.shift === shift && item.status === 'SCHEDULED').length;
    const availableShifts = availability.filter(item => item.available);
    return <section className="wh-scheduling">
        <div className="wh-heading">
            <div><p className="wh-eyebrow">WAVEHOUSE / NHÂN SỰ</p><h2>Lịch làm việc theo khu vực</h2></div>
            <button type="button" onClick={refresh} disabled={busy}>Tải lịch mới nhất</button>
        </div>
        <p className="wh-intro">Nhân viên bán hàng thuộc khu vực; quầy làm việc được quản lý phân công theo từng ca. Lịch không tự thay đổi quyền báo cáo cũ.</p>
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
                <button type="button" disabled={busy} onClick={() => setWeek(day => offsetDay(day, -7))}>Tuần trước</button>
                <strong>{week} → {offsetDay(week, 6)}</strong>
                <button type="button" disabled={busy} onClick={() => setWeek(day => offsetDay(day, 7))}>Tuần sau</button>
            </div>
        </div>
        {areaId && <div className="wh-schedule-grid">
            {manager ? <form className="wh-schedule-panel" onSubmit={assign}>
                <h3>Phân công ca làm việc</h3>
                <label>Ngày làm việc<input type="date" required value={day} onChange={event => setDay(event.target.value)} /></label>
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
                        <select value={branchId} required onChange={event => setBranchId(event.target.value)}>
                            <option value="">Chọn quầy</option>
                            {branches.filter(x => x.isActive).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </select>
                    </label>
                    <p className="wh-schedule-hint">Nhân viên phải đăng ký rảnh ở ca này. Mỗi quầy tối đa 3 người. Backend kiểm tra giới hạn và trùng ca.</p>
                    <p>{dayInViewedWeek ? `Đã phân công: ${occupied}/3 người` : "Ngày đã chọn không nằm trong tuần đang xem; máy chủ sẽ kiểm tra giới hạn."}</p>
                </>
                <button type="submit" className="wh-primary" disabled={busy || !employeeId || !branchId || (dayInViewedWeek && occupied >= 3)}>{busy ? 'Đang lưu…' : 'Phân công nhân viên'}</button>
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
                {!availableShifts.length ? <p className="wh-schedule-hint">Chưa có dữ liệu đăng ký trong tuần.</p> :
                    <ul className="wh-schedule-availability">{availableShifts.map(item => <li key={item.id}>
                        <span>{asDay(item.businessDate)} · {SHIFT_NAMES[item.shift]}</span><strong>{item.user.displayName}</strong>
                    </li>)}</ul>}
            </section>
        </div>}
        <section className="wh-schedule-panel">
            <h3>Phân công trong tuần</h3>
            <div className="wh-schedule-scroll"><table>
                <thead><tr><th>Ngày</th><th>Ca</th><th>Nhân viên</th><th>Quầy</th><th>Trạng thái</th>{manager && <th>Thao tác</th>}</tr></thead>
                <tbody>{assignments.map(item => <tr key={item.id}>
                    <td>{asDay(item.businessDate)}</td><td>{SHIFT_NAMES[item.shift]}</td><td>{item.user.displayName}</td>
                    <td>{item.branch.name}</td><td>{item.status === 'SCHEDULED' ? 'Đã phân công' : 'Đã hủy'}</td>
                    {manager && <td><button type="button" disabled={busy} onClick={() => void changeAssignment(item, item.status === 'SCHEDULED' ? 'CANCELLED' : 'SCHEDULED')}>
                        {item.status === 'SCHEDULED' ? 'Hủy ca' : 'Khôi phục'}</button></td>}
                </tr>)}{!assignments.length && <tr><td colSpan={manager ? 6 : 5}>Chưa có phân công cho tuần này.</td></tr>}</tbody>
            </table></div>
        </section>
    </section>;
}

import { useRef, useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../api';
import type { AuthSession } from '../auth';
import { positionLabel } from '../workforce';

export default function SettingsPage({session,blocked,onChanged,onBusyChange}:{session:AuthSession;blocked:boolean;onChanged:()=>void;onBusyChange:(value:boolean)=>void}) {
    const [current,setCurrent]=useState(''),[next,setNext]=useState(''),[confirmation,setConfirmation]=useState('');
    const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
    const lock=useRef(false);
    async function submit(event:FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (blocked || lock.current || !current || next.length<12 || next.length>128 || next===current || next!==confirmation) return;
        if (!window.confirm('Đổi mật khẩu sẽ kết thúc các phiên đăng nhập hiện tại của tài khoản. Tiếp tục?')) return;
        lock.current=true;setBusy(true);onBusyChange(true);setMessage('');
        try {
            await apiRequest(session,'/auth/change-password',{method:'POST',body:{currentPassword:current,newPassword:next}});
            setCurrent('');setNext('');setConfirmation('');onChanged();
        } catch(e) {
            setMessage(e instanceof ApiError && e.status===429?'Quá nhiều lần thử, hãy thử lại sau 15 phút.':e instanceof Error?e.message:'Không thể xác nhận đổi mật khẩu.');
            setCurrent('');setNext('');setConfirmation('');
        } finally {lock.current=false;setBusy(false);onBusyChange(false);}
    }
    return <section className="wh-settings-card">
        <h2>Thông tin cá nhân</h2>
        <dl><dt>Họ và tên</dt><dd>{session.user.displayName}</dd><dt>Địa chỉ thư điện tử</dt><dd>{session.user.email}</dd><dt>Vai trò</dt><dd>{positionLabel(session.user)}</dd></dl>
        <h3>Thông tin doanh nghiệp</h3><p>Độc Lập Cà Phê</p>
        <h3>Đổi mật khẩu</h3><p>Mật khẩu mới dài 12–128 ký tự. Sau khi đổi thành công cần đăng nhập lại.</p>
        {blocked&&<p role="status">Hãy lưu hoặc đóng các biểu mẫu nghiệp vụ chưa hoàn tất trước khi đổi mật khẩu.</p>}
        {message&&<p role="alert" className="wh-settings-error">{message}</p>}
        <form className="wh-settings-form" onSubmit={submit}>
            <label>Mật khẩu hiện tại<input type="password" autoComplete="current-password" required maxLength={1024} value={current} onChange={e=>setCurrent(e.target.value)} disabled={busy||blocked}/></label>
            <label>Mật khẩu mới<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={next} onChange={e=>setNext(e.target.value)} disabled={busy||blocked}/></label>
            <label>Nhập lại mật khẩu mới<input type="password" autoComplete="new-password" required maxLength={128} value={confirmation} onChange={e=>setConfirmation(e.target.value)} disabled={busy||blocked}/></label>
            {confirmation&&confirmation!==next&&<p role="alert">Mật khẩu xác nhận không khớp.</p>}
            <button className="wh-primary" type="submit" disabled={busy||blocked||!current||next.length<12||next.length>128||next===current||next!==confirmation}>{busy?'Đang đổi mật khẩu…':'Đổi mật khẩu'}</button>
        </form>
        <h3>Cấu hình hệ thống</h3><p>Thông tin doanh nghiệp và cấu hình ca làm chưa có chức năng lưu tại đây.</p>
    </section>;
}

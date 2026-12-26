import { useRef, useState, useEffect } from 'react';
import type { AuthSession } from '../auth';
import { SHIFT_LABEL, isQuantity, type Shift } from './ai4.logic';
import type { Branch } from './ai4.api';
export const feedbackEnabled = import.meta.env.VITE_WAVEHOUSE_AI_FEEDBACK === '1';
type SnapshotRow = {ingredientId:string;unit:string;source:string;modelVersion:string|null;forecast:string;onHand:string;b7Cap:string;baseDelivery:string;reserveDelivery:string;unitPrice:string|null};
type Decision = {branchId:string;sourceBranchId:string;businessDate:string;shift:Shift;budget:string|null;baseCost:string|null;reserveCost:string|null;rows:SnapshotRow[]};
type Saved = {id:string;shift:Shift;choice:'BASE'|'RESERVE';reason:string;createdAt:string;createdById:string;snapshot:{budget:string|null;baseCost:string|null;reserveCost:string|null;rows:(SnapshotRow&{name:string})[]};outcome:null|{note:string;rows:{ingredientId:string;unit:string;actual:string;signedError:string;absoluteError:string}[]};outcomeAt:string|null};
async function api(session:AuthSession,path:string,body?:unknown,signal?:AbortSignal):Promise<unknown>{
    const response=await fetch('/api/ai-feedback'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:`Bearer ${session.token}`,Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal});
    if(!response.ok) throw new Error(`HTTP ${response.status}. Kiểm tra quyền, cấu hình và dữ liệu. Với thao tác lưu, tra cứu lịch sử trước khi thử lại.`);
    return response.json();
}
function vnDay(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
const choiceName=(v:string)=>v==='BASE'?'Cơ sở':'Dự phòng';
export function SaveFeedback({session,decision,valid}:{session:AuthSession;decision:Decision;valid:boolean}){
    const [choice,setChoice]=useState<'BASE'|'RESERVE'>('BASE'); const [reason,setReason]=useState(''); const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false); const [locked,setLocked]=useState(false); const lock=useRef(false);
    const eligible=valid&&decision.businessDate>vnDay()&&decision.rows.length>0&&decision.rows.length<=64;
    async function save(){
        if(lock.current||locked||!eligible||!reason.trim()||!window.confirm('Lưu ảnh chụp kế hoạch này? Chỉ một lựa chọn cho mỗi chi nhánh/ngày/ca, không tạo chứng từ.'))return;
        lock.current=true;setBusy(true);setLocked(true);setMessage('');
        try{await api(session,'',{...decision,choice,reason});setMessage('Đã lưu. Tra cứu bằng chi nhánh và ngày ở mục Lịch sử phản hồi.');}
        catch(e){setMessage(e instanceof Error?e.message:'Không xác định kết quả. Tra cứu lịch sử trước khi thử lại.');}
        finally{lock.current=false;setBusy(false);}
    }
    return <div className="wh-ai4-card"><h4>Ghi nhận lựa chọn kế hoạch (R5.3)</h4><p>Chỉ lưu kế hoạch cho ngày tương lai. Dữ liệu gửi từ trình duyệt chưa xác minh nguồn; chưa được phép dùng để huấn luyện. Không tạo đơn hàng.</p>
        <label>Phương án <select value={choice} disabled={busy||locked} onChange={e=>setChoice(e.target.value==='RESERVE'?'RESERVE':'BASE')}><option value="BASE">Cơ sở</option><option value="RESERVE">Dự phòng</option></select></label>
        <label>Lý do lựa chọn <input value={reason} maxLength={500} disabled={busy||locked} onChange={e=>setReason(e.target.value)}/></label>
        <button type="button" disabled={!eligible||busy||locked||!reason.trim()} onClick={()=>void save()}>{busy?'Đang lưu…':'Lưu lựa chọn'}</button>
        {!eligible&&<p>Chọn ngày tương lai và kiểm tra các đơn giá đã nhập; tối đa 64 nguyên liệu.</p>}{message&&<p role="status">{message}</p>}
    </div>;
}
function Outcome({session,item,finished}:{session:AuthSession;item:Saved;finished:boolean}){
    const [values,setValues]=useState<Record<string,string>>({}); const [note,setNote]=useState(''); const [locked,setLocked]=useState(false); const [message,setMessage]=useState('');const lock=useRef(false);
    const valid=item.snapshot.rows.every(r=>{const v=values[r.ingredientId];return isQuantity(v)&&/^(0|[1-9]\d{0,17})(\.\d{1,6})?$/.test(v)&&(r.unit!=='piece'||!v.includes('.')||/^0*$/.test(v.split('.')[1]??''));});
    async function save(){if(lock.current||locked||!finished||!valid||!note.trim()||!window.confirm('Xác nhận số lượng thực tế đã nhập? Chỉ lưu một lần, chưa xác minh số liệu.'))return;lock.current=true;setLocked(true);try{await api(session,`/${item.id}/outcome`,{note,rows:item.snapshot.rows.map(r=>({ingredientId:r.ingredientId,actual:values[r.ingredientId]}))});setMessage('Đã lưu. Bấm Tải lịch sử để xem kết quả.');}catch(e){setMessage(e instanceof Error?e.message:'Không xác định kết quả. Tải lại lịch sử.');}finally{lock.current=false;}}
    return <div className="wh-ai4-card"><h4>{SHIFT_LABEL[item.shift]} · {choiceName(item.choice)}</h4><p>Lý do: {item.reason} · {new Date(item.createdAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</p><p>Ngân sách: {item.snapshot.budget??'Chưa nhập'} · Cơ sở: {item.snapshot.baseCost??'Chưa đủ giá'} · Dự phòng: {item.snapshot.reserveCost??'Chưa đủ giá'} (VNĐ)</p>
    <div className="wh-ai4-scroll"><table className="wh-ai4-table"><thead><tr><th>Nguyên liệu</th><th>Dự báo / nguồn</th><th>Giao đã chọn</th><th>Tiêu hao thực tế</th><th>Sai số thực tế − dự báo</th></tr></thead><tbody>{item.snapshot.rows.map(r=>{const actual=item.outcome?.rows.find(a=>a.ingredientId===r.ingredientId);return <tr key={r.ingredientId}><td>{r.name} ({r.unit})</td><td>{r.forecast} · {r.source} {r.modelVersion??''}</td><td>{item.choice==='BASE'?r.baseDelivery:r.reserveDelivery}</td><td>{item.outcome?actual?.actual??'—':finished?<input aria-label={`Tiêu hao ${r.name}`} inputMode="decimal" maxLength={25} value={values[r.ingredientId]??''} disabled={locked} onChange={e=>{const v=e.target.value;setValues(old=>({...old,[r.ingredientId]:v}));}}/>:'Chưa kết thúc ngày'}</td><td>{actual?.signedError??'—'}</td></tr>;})}</tbody></table></div>
    {item.outcome?<p>Đã ghi nhận (chưa xác minh): {item.outcome.note}</p>:finished?<><label>Nguồn số liệu / ghi chú <input maxLength={500} value={note} disabled={locked} onChange={e=>setNote(e.target.value)}/></label><button type="button" disabled={locked||!valid||!note.trim()} onClick={()=>void save()}>Lưu kết quả thực tế</button></>:<p>Chỉ ghi nhận sau khi hết ngày kinh doanh (giờ Việt Nam).</p>}{message&&<p role="alert">{message}</p>}</div>;
}
export function FeedbackHistory({session,branches}:{session:AuthSession;branches:Branch[]}){
    const [branch,setBranch]=useState('');const [date,setDate]=useState(vnDay);const [items,setItems]=useState<Saved[]>([]);const [day,setDay]=useState('');const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);const [epoch,setEpoch]=useState(0);const request=useRef<AbortController|null>(null);
    useEffect(()=>()=>request.current?.abort(),[]);
    function reset(){request.current?.abort();request.current=null;setItems([]);setDay('');setMessage('');setBusy(false);}
    async function load(){if(!branch||!date)return;reset();const c=new AbortController();request.current=c;setBusy(true);try{const data=await api(session,'?'+new URLSearchParams({branchId:branch,businessDate:date}),undefined,c.signal) as {items:Saved[];serverDay:string};if(!Array.isArray(data.items)||data.items.length>3||!/^\d{4}-\d{2}-\d{2}$/.test(data.serverDay)||data.items.some(r=>!r.id||!Array.isArray(r.snapshot?.rows)||!r.snapshot.rows.length||r.snapshot.rows.length>64))throw new Error('Phản hồi không hợp lệ');if(!c.signal.aborted){setItems(data.items);setDay(data.serverDay);setEpoch(e=>e+1);setMessage(data.items.length?'':'Không có lựa chọn đã lưu.');}}catch(e){if(!c.signal.aborted)setMessage(e instanceof Error?e.message:'Không tải được lịch sử');}finally{if(request.current===c){request.current=null;setBusy(false);}}}
    return <section className="wh-ai4-card" aria-label="Lịch sử phản hồi AI"><h3>Lịch sử phản hồi AI</h3><p>Chọn chi nhánh và ngày đã lập kế hoạch. Số liệu nhập tay chưa xác minh; không tự học, không thay đổi tồn kho.</p><div className="wh-ai4-fields"><label>Chi nhánh <select value={branch} onChange={e=>{reset();setBranch(e.target.value);}}><option value="">Chọn chi nhánh</option>{branches.map(b=><option key={b.id} value={b.id}>{b.code} · {b.name}</option>)}</select></label><label>Ngày kinh doanh <input type="date" value={date} onChange={e=>{reset();setDate(e.target.value);}}/></label></div><button type="button" disabled={!branch||!date||busy} onClick={()=>void load()}>{busy?'Đang tải…':'Tải lịch sử'}</button>{message&&<p role="status">{message}</p>}{items.map(item=><Outcome key={`${item.id}/${epoch}`} session={session} item={item} finished={date<day}/>)}</section>;
}

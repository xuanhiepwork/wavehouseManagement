import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api';
import { mergeReferencePrices } from './reference-prices';
import { dateOnly } from '../dashboard/dashboard.logic';
import { formatQuantity, SHIFT_LABEL, sourceLabel, type AI4View, type AI4Row } from './ai4.logic';
import { planRow } from './adaptive-plan';
import { compareBudget } from './budget-plan';
import type { AuthSession } from '../auth';
import { feedbackEnabled, SaveFeedback } from './FeedbackPanel';
const money = (n: bigint | null) => n === null ? 'Chưa đủ dữ liệu' : n.toLocaleString('vi-VN') + ' đ';
export default function AdaptivePlanPanel({view,session,sourceBranchId}: {view: AI4View;session:AuthSession;sourceBranchId:string}) {
    const [selected, setSelected] = useState('');
    const branches = [...new Map(view.rows.map(r => [r.destinationBranchId, r.destinationBranchName]))];
    const branch = branches.some(([id]) => id === selected) ? selected : branches[0]?.[0];
    const rows = view.rows.filter(r => r.destinationBranchId === branch);
    return <section className="wh-ai4-card" aria-label="Kế hoạch theo chi nhánh">
        <h3>Kế hoạch nguyên liệu theo chi nhánh</h3>
        <p>{view.businessDate} · {SHIFT_LABEL[view.shift]}</p>
        <label>Chi nhánh <select value={branch ?? ''} onChange={e => setSelected(e.target.value)}>{branches.map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <p>So sánh nhu cầu cơ sở và dự phòng 10% (quy tắc thử nghiệm, không phải kết quả học máy). Lượng giao bị giới hạn bởi đề xuất B7 hiện tại; chưa xác nhận tồn kho nguồn tại thời điểm giao. Không tạo chứng từ.</p>
        {rows.length ? <BranchBudget key={`${branch}:${view.businessDate}:${view.shift}:${sourceBranchId}`} rows={rows} session={session} view={view} sourceBranchId={sourceBranchId}/> : <p>Không có dữ liệu cho chi nhánh.</p>}
        <p>Đơn giá nhập thủ công hoặc tham chiếu R7, chỉ tính chi phí lượng giao đề xuất, không phải giá vốn kế toán. Dữ liệu demo không được dùng để xác nhận hiệu quả kinh doanh.</p>
    </section>;
}
function BranchBudget({rows,session,view,sourceBranchId}: {rows: AI4Row[];session:AuthSession;view:AI4View;sourceBranchId:string}) {
    const [budget,setBudget]=useState('');
    const [prices,setPrices]=useState<Record<string,string>>({});
    const [priceBusy,setPriceBusy]=useState(false);
    const [priceMessage,setPriceMessage]=useState('');
    const request=useRef<AbortController|null>(null);
    useEffect(()=>()=>{request.current?.abort();request.current=null;},[session.token,view.businessDate,view.shift,sourceBranchId]);
    async function importPrices(){
        if(request.current) return;
        const controller=new AbortController(); request.current=controller;setPriceBusy(true);setPriceMessage('');
        try{
            const today=dateOnly();const query=new URLSearchParams({from:today,to:today,branchId:rows[0]!.destinationBranchId});
            const raw=await apiRequest<{data?:{version?:string;branchId?:string;from?:string;to?:string;ingredients?:unknown}}>(session,`/dashboard/cost-overview?${query}`,{signal:controller.signal});
            if(controller.signal.aborted) return;
            if(raw?.data?.version!=='R7_REFERENCE_V1'||raw.data.branchId!==rows[0]!.destinationBranchId||raw.data.from!==today||raw.data.to!==today) throw new Error('Invalid reference');
            const ingredients=raw.data.ingredients;
            mergeReferencePrices(rows,{},ingredients); // validate before scheduling state update
            setPrices(current=>mergeReferencePrices(rows,current,ingredients));
            setPriceMessage('Đã điền giá tham chiếu hợp lệ vào các ô trống. Ô chưa đủ giá vẫn để trống; kiểm tra lại trước khi chọn phương án.');
        }catch{if(!controller.signal.aborted)setPriceMessage('Không tải được đơn giá R7. Có thể tiếp tục nhập thủ công.');}
        finally{if(request.current===controller){request.current=null;setPriceBusy(false);}}
    }
    if (new Set(rows.map(r=>r.ingredientId)).size !== rows.length) return <p role="alert">Dữ liệu trùng nguyên liệu, không thể tính ngân sách.</p>;
    const plans=rows.map(r=>({r,a:planRow(r,0),b:planRow(r,10)}));
    const result=compareBudget(plans.map(({r,a,b})=>({id:r.ingredientId,base:a.delivery,reserve:b.delivery})),prices,budget);
    const status=(fits:boolean|null)=>fits===null?'Chưa xác định':fits?'Trong ngân sách':'Vượt ngân sách';
    const recommendation=result.baseFits===null || result.reserveFits===null ? 'Nhập ngân sách và đủ đơn giá hợp lệ để so sánh.' : result.reserveFits ? 'Phương án dự phòng nằm trong ngân sách; kiểm tra lượng còn thiếu trước khi chọn.' : result.baseFits ? 'Ưu tiên phương án cơ sở trong ngân sách; kiểm tra lượng còn thiếu.' : 'Cả hai phương án vượt ngân sách. Cần điều chỉnh kế hoạch hoặc ngân sách.';
    const decision={branchId:rows[0]!.destinationBranchId,sourceBranchId,businessDate:view.businessDate,shift:view.shift,budget:result.cap?.toString()??null,baseCost:result.baseCost?.toString()??null,reserveCost:result.reserveCost?.toString()??null,rows:plans.map(({r,a,b})=>({ingredientId:r.ingredientId,unit:r.unit,source:r.source,modelVersion:r.modelVersion,forecast:r.effectiveDemand,onHand:r.onHand,b7Cap:r.proposedDeliveryQuantity,baseDelivery:a.delivery,reserveDelivery:b.delivery,unitPrice:(a.delivery==='0'&&b.delivery==='0')?null:(prices[r.ingredientId]??'').trim()||null}))};
    return <>
        <div className="wh-ai4-fields"><label>Ngân sách giao nguyên liệu (VNĐ)<input inputMode="numeric" value={budget} maxLength={18} placeholder="Ví dụ: 150000" onChange={e=>setBudget(e.target.value)}/></label></div>
        {budget!=='' && result.cap===null && <p role="alert">Ngân sách phải là số nguyên không âm, tối đa 18 chữ số.</p>}
        {session.user.role==='ADMIN'&&<><button type="button" disabled={priceBusy} onClick={()=>{void importPrices();}}>{priceBusy?'Đang tải đơn giá…':'Điền đơn giá tham chiếu R7'}</button>{priceMessage&&<p role="status">{priceMessage}</p>}</>}
        <p>Nhập đơn giá VNĐ trên mỗi g, ml hoặc cái; dùng dấu chấm cho phần thập phân (tối đa 6 chữ số). Đổi chi nhánh sẽ xóa giá và ngân sách đang nhập.</p>
        <div className="wh-ai4-scroll"><table className="wh-ai4-table"><thead><tr><th>Nguyên liệu</th><th>Nguồn / phiên bản</th><th>Tồn hiện tại</th><th>Giao cơ sở</th><th>Thiếu sau giao</th><th>Giao dự phòng</th><th>Thiếu sau giao dự phòng</th><th>Đơn giá tham chiếu</th></tr></thead><tbody>{plans.map(({r,a,b})=><tr key={r.ingredientId}><td>{r.ingredientName} ({r.unit})</td><td>{sourceLabel(r.source)} {r.modelVersion ?? ''}</td><td>{formatQuantity(r.onHand)}</td><td>{formatQuantity(a.delivery)}</td><td>{formatQuantity(a.remaining)}</td><td>{formatQuantity(b.delivery)}</td><td>{formatQuantity(b.remaining)}</td><td><input aria-label={`Đơn giá ${r.ingredientName} (VNĐ/${r.unit})`} inputMode="decimal" maxLength={48} value={prices[r.ingredientId] ?? ''} onChange={e=>{const value=e.target.value;setPrices(p=>({...p,[r.ingredientId]:value}));}} aria-invalid={result.invalid.includes(r.ingredientId)}/></td></tr>)}</tbody></table></div>
        {(result.missing.length>0 || result.invalid.length>0) && <p role="status">Thiếu đơn giá: {result.missing.length} · Không hợp lệ: {result.invalid.length}. Chưa thể kết luận tổng chi phí.</p>}
        <div className="wh-ai4-card"><h4>So sánh ngân sách</h4><p>Cơ sở: <strong>{money(result.baseCost)}</strong> · {status(result.baseFits)}</p><p>Dự phòng: <strong>{money(result.reserveCost)}</strong> · {status(result.reserveFits)}</p><p>Đề xuất: {recommendation}</p><small>Chi phí làm tròn lên đến đồng sau khi cộng toàn bộ nguyên liệu. Trong ngân sách không đồng nghĩa đủ nguyên liệu.</small></div>
        {feedbackEnabled && session.user.role==='ADMIN' && <SaveFeedback session={session} decision={decision} valid={result.invalid.length===0&&(budget===''||result.cap!==null)}/>}
    </>;
}

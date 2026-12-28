import { useEffect, useState } from 'react';
import type { AuthSession } from '../auth';
import { apiRequest } from '../api';
import type { DashboardFilters } from './dashboard.api';
import { formatMoney } from './dashboard.logic';

type Row = Record<string, unknown>;
const row = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v);
const labels: Record<string,string> = { DIRECT_PURCHASE:'Phiếu nhập trực tiếp', PRODUCTION_OR_PURCHASE:'Sản xuất / mua', PRODUCTION_UNRESOLVED:'Chưa đủ giá sản xuất', NO_VALID_RECEIPTS:'Thiếu giá nhập hợp lệ', BRANCH:'Chi nhánh', WAREHOUSE:'Kho trung tâm' };
const str = (v: unknown) => typeof v === 'string' ? (Object.prototype.hasOwnProperty.call(labels,v) ? labels[v] : v) : '—';
const money = (v: unknown) => formatMoney(typeof v === 'string' && /^-?\d+(?:\.\d+)?$/.test(v) ? v : null);
const list = (v: unknown): Row[] => Array.isArray(v) && v.every(row) ? v : [];
function Table({ rows, cols }: { rows: Row[]; cols: [string, string, boolean?][] }) {
    const [page,setPage] = useState(0); const last = Math.max(0,Math.ceil(rows.length/25)-1); const p=Math.min(page,last);
    return rows.length ? <><div className="w6-table-scroll"><table className="w6-table"><thead><tr>{cols.map(c=><th key={c[0]}>{c[1]}</th>)}</tr></thead>
        <tbody>{rows.slice(p*25,p*25+25).map((r,i)=><tr key={str(r.id)+':'+i}>{cols.map(c=><td key={c[0]}>{c[2]?money(r[c[0]]):typeof r[c[0]]==='number'?String(r[c[0]]):str(r[c[0]])}</td>)}</tr>)}</tbody></table></div>
        <div className="w74-pagination"><button type="button" disabled={p===0} onClick={()=>setPage(p-1)}>Trước</button><span>{p+1}/{last+1} · {rows.length} dòng</span><button type="button" disabled={p===last} onClick={()=>setPage(p+1)}>Sau</button></div></> : <p className="w6-empty">Chưa có dữ liệu.</p>;
}
export default function CostOverview({ session, filters }: { session: AuthSession; filters: DashboardFilters }) {
    const [result,setResult] = useState<{key:string;data:Row}|null>(null);
    const [error,setError] = useState(''); const [busy,setBusy] = useState(false); const [reload,setReload] = useState(0);
    const {from,to,branchId}=filters; const key=JSON.stringify([session.token,from,to,branchId,reload]);
    useEffect(()=>{
        const controller=new AbortController(); let live=true;
        const query=new URLSearchParams({from,to}); if(branchId) query.set('branchId',branchId);
        setBusy(true);setError('');setResult(null);
        void apiRequest<unknown>(session,`/dashboard/cost-overview?${query}`,{signal:controller.signal}).then(raw=>{
            if(!row(raw)||!row(raw.data)||raw.data.version!=='R7_REFERENCE_V1'||raw.data.from!==from||raw.data.to!==to||(raw.data.branchId??'')!==branchId||!row(raw.data.totals)||!['branches','ingredients','products','components','stock','batches'].every(k=>Array.isArray((raw.data as Row)[k]) && ((raw.data as Row)[k] as unknown[]).every(row))) throw new Error('Phản hồi chi phí không hợp lệ.');
            if(live)setResult({key,data:raw.data});
        }).catch(()=>{if(live)setError('Không tải được báo cáo chi phí.');}).finally(()=>{if(live)setBusy(false);});
        return ()=>{live=false;controller.abort();};
    },[session.token,from,to,branchId,reload]);
    const data=result?.key===key?result.data:null; const totals=data&&row(data.totals)?data.totals:null;
    return <section className="w6-panel" aria-label="Chi phí và giá vốn"><div className="w6-panel-head"><h3>Hiệu quả kinh doanh — giá vốn ước tính</h3><button type="button" disabled={busy} onClick={()=>setReload(n=>n+1)}>Tải lại</button></div>
        <p className="w6-note">Giá tham chiếu toàn chuỗi theo bình quân gia quyền nguồn mua trực tiếp và đầu ra sản xuất đủ điều kiện đã ghi sổ đến hiện tại, áp dụng công thức đang hoạt động. Không phải giá vốn lịch sử, không gồm nhân công, thuê mặt bằng, phí vận hành. Giá đầu ra sản xuất chỉ dùng mẻ một loại đầu ra, đủ giá đầu vào mua trực tiếp; chuỗi sản xuất nhiều cấp và mẻ nhiều đầu ra chưa được định giá. Không tự sửa tồn kho.</p>
        {busy&&<p role="status">Đang tải chi phí…</p>}{error&&<p role="alert" className="w6-error">{error}</p>}
        {data&&totals&&<><p className="w6-source">Kỳ bán hàng: {from} → {to} · {String(totals.reports)} báo cáo đã duyệt · {String(totals.missing)}/{String(totals.lines)} dòng thiếu giá vốn · {String(totals.unpricedReports)} báo cáo chưa đủ giá vốn</p>
        <div className="w6-kpis">{[['Doanh thu kỳ vọng',money(totals.revenue)],['Giá vốn ước tính',money(totals.cost)],['Lợi nhuận gộp dự kiến',money(totals.profit)],['Biên lợi nhuận',typeof totals.margin==='string'?`${totals.margin}%`:'—']].map(([label,value])=><article key={label} className="w6-kpi"><span>{label}</span><strong>{value}</strong></article>)}</div>
        {totals.cost===null&&<p className="w6-note">Chưa đủ dữ liệu để tính giá vốn toàn kỳ. Không suy diễn phần thiếu là 0.</p>}
        <h4>So sánh chi nhánh</h4><Table rows={list(data.branches)} cols={[["code","Chi nhánh"],["reports","Báo cáo"],["unpricedReports","Báo cáo thiếu giá vốn"],["missing","Dòng thiếu"],["revenue","Doanh thu",true],["cost","Giá vốn",true],["profit","Lợi nhuận gộp",true]]}/>
        <details><summary>Đơn giá nguyên liệu tham chiếu toàn chuỗi</summary><Table rows={list(data.ingredients)} cols={[["code","Mã"],["name","Nguyên liệu"],["unit","Đơn vị"],["cost","Giá/đơn vị",true],["reason","Nguồn / lý do"]]}/></details>
        <details><summary>Giá vốn sản phẩm theo size và công thức hiện tại</summary><Table rows={list(data.products)} cols={[["name","Sản phẩm"],["size","Size"],["price","Giá bán",true],["cost","Giá vốn/ly",true],["profit","Chênh lệch/ly",true]]}/></details>
        <details><summary>Chi phí thành phần công thức</summary><Table rows={list(data.components)} cols={[["name","Sản phẩm"],["size","Size"],["ingredient","Nguyên liệu"],["quantity","Định lượng"],["unit","Đơn vị"],["unitCost","Giá/đơn vị",true],["cost","Chi phí",true]]}/></details>
        <details><summary>Giá trị các số dư tồn kho đã ghi nhận (không phải tồn cuối kỳ)</summary><Table rows={list(data.stock)} cols={[["kind","Phạm vi"],["rows","Số dư"],["missing","Số dư chưa định giá"],["value","Giá trị ước tính",true]]}/></details>
        {!branchId&&<details><summary>Chi phí nguyên liệu mẻ sản xuất trong kỳ</summary><p className="w6-small">Đơn giá đầu ra chỉ tính cho mẻ có đúng một loại đầu ra và đủ giá đầu vào. Không cộng chi phí mẻ lần nữa vào giá vốn bán hàng.</p><Table rows={list(data.batches)} cols={[["code","Mẻ"],["warehouse","Kho"],["cost","Chi phí đầu vào",true],["output","Đầu ra"],["outputUnit","Đơn vị"],["unitCost","Giá/đơn vị đầu ra",true]]}/></details>}
        </>}
    </section>;
}

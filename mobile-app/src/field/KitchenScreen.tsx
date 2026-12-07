import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { getAuthSnapshot, subscribeAuth } from '../auth/session.ts';
import { kitchenApi } from './field.api.ts';
import { canSeeKitchen, validateKitchenDraft } from './kitchen-model.ts';
import type { BatchDraft, ReceiptDraft, KitchenIngredient, KitchenLine, ReceiptLine } from './kitchen-model.ts';
import { FieldFormChoice, FieldFormTextInput, FieldFormQuantityInput } from './FieldForm.ts';
import { Action, Copy, Header, LoadControl, Page, Panel, Selection, StateNotice, Status, Warning, useFieldRead } from './field.ui.tsx';

type Mode = 'balance' | 'movement' | 'receipt' | 'batch';
const modes = [{code:'balance',label:'Tồn kho'},{code:'movement',label:'Biến động'},{code:'receipt',label:'Phiếu nhập'},{code:'batch',label:'Mẻ pha chế'}] as const;
const blankReceipt = (): ReceiptDraft => ({code:'',note:'',supplierName:'',items:[]});
const blankBatch = (): BatchDraft => ({code:'',note:'',inputs:[],outputs:[]});

function Lines({ title, rows, onChange, ingredients, cost=false, disabled }: {title:string;rows:ReceiptLine[];onChange:(rows:ReceiptLine[])=>void;ingredients:KitchenIngredient[];cost?:boolean;disabled:boolean}) {
  const [search,setSearch]=useState('');
  const [choice,setChoice]=useState<string|null>(null);
  const query=search.trim().toLocaleLowerCase('vi-VN');
  const available=ingredients.filter(i=>!rows.some(r=>r.ingredientId===i.id)&&`${i.code} ${i.name}`.toLocaleLowerCase('vi-VN').includes(query));
  const selected=available.find(i=>i.id===choice);
  return <Panel><Header>{title} · {rows.length}/50</Header>
    <FieldFormTextInput label="Tìm nguyên liệu theo tên hoặc mã" value={search} onChangeText={setSearch} disabled={disabled}/>
    <Copy small>Hiển thị tối đa 12 kết quả phù hợp. Tìm theo mã nếu danh sách dài.</Copy>
    <FieldFormChoice label="Nguyên liệu" value={choice} onChange={setChoice} disabled={disabled} options={available.slice(0,12).map(i=>({value:i.id,label:`${i.code} · ${i.name}`,description:i.unit}))}/>
    <Action secondary label="Thêm dòng" disabled={disabled||!selected||rows.length>=50} onPress={()=>{if(selected){onChange([...rows,{ingredientId:selected.id,quantity:'',unitCost:'0'}]);setChoice(null);setSearch('');}}}/>
    {rows.map((row,index)=>{const ingredient=ingredients.find(i=>i.id===row.ingredientId);return <Panel key={row.ingredientId}>
      <Header>{ingredient?.name??row.ingredientId}</Header>
      <FieldFormQuantityInput label="Số lượng" value={row.quantity} unit={ingredient?.unit} disabled={disabled} onChangeText={quantity=>onChange(rows.map((r,i)=>i===index?{...r,quantity}:r))}/>
      {cost?<FieldFormQuantityInput label="Đơn giá nhập (VND)" value={row.unitCost} disabled={disabled} onChangeText={unitCost=>onChange(rows.map((r,i)=>i===index?{...r,unitCost}:r))}/>:null}
      <Action secondary label="Bỏ dòng" disabled={disabled} onPress={()=>onChange(rows.filter((_,i)=>i!==index))}/>
    </Panel>;})}
  </Panel>;
}
const stripCost=(rows:KitchenLine[]):KitchenLine[]=>rows.map(({ingredientId,quantity})=>({ingredientId,quantity}));
const editable=(rows:KitchenLine[]):ReceiptLine[]=>rows.map(r=>({...r,unitCost:'0'}));

function WarehouseWork({id, name, busy, setBusy, locked, setLocked}: {id:string;name:string;busy:boolean;setBusy:(v:boolean)=>void;locked:boolean;setLocked:(v:boolean)=>void}) {
  const [mode,setMode]=useState<Mode>('balance');
  const [receipt,setReceipt]=useState(blankReceipt);
  const [batch,setBatch]=useState(blankBatch);
  const [review,setReview]=useState<'create'|string|null>(null);
  const [writeError,setWriteError]=useState<unknown>(null);
  const [message,setMessage]=useState('');
  const lock=useRef(false);
  const ingredients=useFieldRead(useCallback((signal:AbortSignal)=>kitchenApi.ingredients(signal),[]));
  const balances=useFieldRead(useCallback((signal:AbortSignal)=>kitchenApi.balances(id,signal),[id]));
  const movements=useFieldRead(useCallback((signal:AbortSignal)=>kitchenApi.movements(id,signal),[id]));
  const receipts=useFieldRead(useCallback((signal:AbortSignal)=>kitchenApi.receipts(id,signal),[id]));
  const batches=useFieldRead(useCallback((signal:AbortSignal)=>kitchenApi.batches(id,signal),[id]));
  const refreshAll=async()=>{await Promise.all([ingredients.refresh(),balances.refresh(),movements.refresh(),receipts.refresh(),batches.refresh()]);};
  const error=mode==='receipt'?validateKitchenDraft('receipt',receipt,ingredients.value??[]):validateKitchenDraft('batch',batch,ingredients.value??[]);
  const documents=mode==='receipt'?receipts.value:mode==='batch'?batches.value:null;
  const reviewedDoc=documents?.find(doc=>doc.id===review);
  const write=async()=>{
    if(lock.current||locked||!review||!documents)return;
    const creating=review==='create';
    if(creating&&(!ingredients.value||error))return;
    if(!creating&&reviewedDoc?.status!=='DRAFT')return;
    lock.current=true;setBusy(true);setReview(null);setWriteError(null);setMessage('');
    try {
      if(mode==='receipt'){
        if(creating){await kitchenApi.createReceipt(id,{...receipt,code:receipt.code.trim().toUpperCase()});setReceipt(blankReceipt());}
        else await kitchenApi.postReceipt(review);
      }else if(mode==='batch'){
        if(creating){await kitchenApi.createBatch(id,{...batch,code:batch.code.trim().toUpperCase()});setBatch(blankBatch());}
        else await kitchenApi.postBatch(review);
      }
      setMessage(creating?'Máy chủ đã xác nhận tạo bản nháp.':'Máy chủ đã xác nhận ghi sổ.');
      await refreshAll();
    } catch(e){setWriteError(e);setLocked(true);await refreshAll();}
    finally{lock.current=false;setBusy(false);}
  };
  const disabled=busy||locked||review!==null;
  const group=mode==='balance'?balances:mode==='movement'?movements:mode==='receipt'?receipts:batches;
  return <><Header>{name}</Header><Selection options={modes} value={mode} onChange={next=>{if(!busy&&!locked){setMode(next);setReview(null);setMessage('');}}}/>
    {busy?<Warning>Đang gửi thao tác. Không gửi lại.</Warning>:null}
    {writeError?<StateNotice error={writeError}/>:null}
    {locked?<Panel><Warning>Thao tác chưa được xác nhận. Không gửi lại. Đối chiếu mã chứng từ và trạng thái trên máy chủ hoặc liên hệ quản lý. Chỉ mở khóa sau khi xác minh.</Warning>
      <Action secondary label="Tải lại dữ liệu để đối chiếu" disabled={busy} onPress={()=>{void refreshAll();}}/>
      <Action secondary label="Đã đối chiếu, mở khóa thao tác" disabled={busy||documents===null||group.loading||!!group.error} onPress={()=>{setLocked(false);setWriteError(null);}}/>
    </Panel>:null}
    {message?<Panel><Copy>{message}</Copy></Panel>:null}
    {mode==='balance'?balances.value?.map(b=><Panel key={b.ingredientId}><Header>{b.ingredient.name}</Header><Copy>{b.quantity} {b.ingredient.unit}</Copy></Panel>):null}
    {mode==='movement'?movements.value?.map(m=><Panel key={m.id}><Header>{m.ingredient.name}</Header><Copy>{({RECEIPT:'Nhập kho',PRODUCTION_INPUT:'Xuất pha chế',PRODUCTION_OUTPUT:'Nhập thành phẩm'} as Record<string,string>)[m.kind]??m.kind} · {m.delta} {m.ingredient.unit}</Copy><Copy small>Sau biến động: {m.quantityAfter} · {m.createdAt}</Copy></Panel>):null}
    {documents?.map(doc=><Panel key={doc.id}><Header>{doc.code}</Header><Status>{doc.status}</Status>
      {doc.note?<Copy small>{doc.note}</Copy>:null}
      {'items' in doc?doc.items.map(l=><Copy key={l.ingredientId}>{ingredients.value?.find(i=>i.id===l.ingredientId)?.name??l.ingredientId}: {l.quantity} · đơn giá {l.unitCost}</Copy>):<><Copy>Đầu vào</Copy>{doc.inputs.map(l=><Copy key={l.ingredientId}>{ingredients.value?.find(i=>i.id===l.ingredientId)?.name??l.ingredientId}: {l.quantity}</Copy>)}<Copy>Đầu ra</Copy>{doc.outputs.map(l=><Copy key={l.ingredientId}>{ingredients.value?.find(i=>i.id===l.ingredientId)?.name??l.ingredientId}: {l.quantity}</Copy>)}</>}
      {doc.status==='DRAFT'?<Action secondary label={`Xem lại để ghi sổ ${doc.code}`} disabled={disabled} onPress={()=>setReview(doc.id)}/>:null}
    </Panel>)}
    {group.value?.length===0?<Panel><Copy>Chưa có dữ liệu trong phạm vi này.</Copy></Panel>:null}
    <LoadControl loading={group.loading} error={group.error} onRefresh={()=>{void group.refresh();}}/>
    {mode==='receipt'||mode==='batch'?<><Header>Tạo chứng từ nháp</Header><Copy small>Chỉ ghi sổ sau khi kiểm tra chứng từ. Không tự động cập nhật tồn kho khi tạo nháp.</Copy>
      {ingredients.error?<StateNotice error={ingredients.error}/>:null}
      {ingredients.value?<Panel>
        <FieldFormTextInput label="Mã chứng từ" value={mode==='receipt'?receipt.code:batch.code} onChangeText={code=>mode==='receipt'?setReceipt(r=>({...r,code})):setBatch(b=>({...b,code}))} disabled={disabled} maxLength={40} autoCapitalize="characters"/>
        <FieldFormTextInput label="Ghi chú" value={mode==='receipt'?receipt.note:batch.note} onChangeText={note=>mode==='receipt'?setReceipt(r=>({...r,note})):setBatch(b=>({...b,note}))} disabled={disabled} maxLength={500}/>
        {mode==='receipt'?<><FieldFormTextInput label="Nhà cung cấp" value={receipt.supplierName} onChangeText={supplierName=>setReceipt(r=>({...r,supplierName}))} disabled={disabled} maxLength={160}/>
          <Lines title="Nguyên liệu nhập" rows={receipt.items} onChange={items=>setReceipt(r=>({...r,items}))} ingredients={ingredients.value} cost disabled={disabled}/></>:<>
          <Lines title="Nguyên liệu đầu vào" rows={editable(batch.inputs)} onChange={rows=>setBatch(b=>({...b,inputs:stripCost(rows)}))} ingredients={ingredients.value} disabled={disabled}/>
          <Lines title="Thành phẩm đầu ra" rows={editable(batch.outputs)} onChange={rows=>setBatch(b=>({...b,outputs:stripCost(rows)}))} ingredients={ingredients.value} disabled={disabled}/></>}
        {error?<Copy small>{error}</Copy>:null}
        <Action label="Xem lại bản nháp" disabled={disabled||!!error||documents===null} onPress={()=>setReview('create')}/>
      </Panel>:<LoadControl loading={ingredients.loading} error={ingredients.error} onRefresh={()=>{void ingredients.refresh();}}/>}
      {review?<Panel><Header>Xác nhận thao tác</Header><Warning>{review==='create'?`Tạo bản nháp ${mode==='receipt'?receipt.code:batch.code} tại ${name}. Chưa thay đổi tồn kho.`:`Ghi sổ ${reviewedDoc?.code??''} tại ${name}. Thao tác ảnh hưởng tồn kho và không thể gửi lại tùy tiện.`}</Warning>
        <Action label="Xác nhận" disabled={busy||locked||documents===null||(review==='create'?!!error:reviewedDoc?.status!=='DRAFT')} onPress={()=>{void write();}}/>
        <Action secondary label="Hủy xác nhận" disabled={busy} onPress={()=>setReview(null)}/>
      </Panel>:null}
    </>:null}
  </>;
}
function KitchenWorkspace(){
  const [warehouse,setWarehouse]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [locked,setLocked]=useState(false);
  const warehouses=useFieldRead(useCallback((signal:AbortSignal)=>kitchenApi.warehouses(signal),[]));
  const allowed=warehouses.value?.filter(w=>w.isActive)??[];
  const chosen=allowed.find(w=>w.id===warehouse);
  return <Page compact title="Kho bếp trung tâm" lead="Chỉ các kho được máy chủ cấp quyền. Phiếu nhập và mẻ pha chế có bước xác nhận ghi sổ riêng.">
    <Panel><FieldFormChoice label="Chọn kho" value={warehouse} onChange={setWarehouse} disabled={busy||locked} options={allowed.map(w=>({value:w.id,label:w.name,description:w.code}))}/>
      {warehouses.value&&allowed.length===0?<Copy>Chưa có kho hoạt động được cấp quyền. Liên hệ quản trị viên.</Copy>:null}
      <LoadControl loading={warehouses.loading} error={warehouses.error} onRefresh={()=>{if(!busy&&!locked)void warehouses.refresh();}}/>
    </Panel>
    {chosen?<WarehouseWork key={chosen.id} id={chosen.id} name={chosen.name} busy={busy} setBusy={setBusy} locked={locked} setLocked={setLocked}/>:null}
  </Page>;
}
export function KitchenScreen(){
  const {user,generation}=useSyncExternalStore(subscribeAuth,getAuthSnapshot,getAuthSnapshot);
  if(!user||!canSeeKitchen(user))return <Page title="Không có quyền"><Warning>Kho bếp chỉ dành cho nhân viên vận hành được phân công, quản lý tổng và quản trị viên.</Warning></Page>;
  return <KitchenWorkspace key={generation}/>;
}

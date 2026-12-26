import { call } from '../field.api';
import { challenge, checklist, summary, uuid, type CaptureType, type Challenge } from './model';
function segment(id:string){if(!uuid(id))throw Error('Mã ca không hợp lệ.');return encodeURIComponent(id);}
export const captureApi={
  list:async(id:string,signal?:AbortSignal)=>checklist(await call<unknown>(`/capture-sessions?assignmentId=${segment(id)}`,'GET',undefined,signal),id),
  issue:async(id:string,event:CaptureType,signal?:AbortSignal)=>challenge(await call<unknown>('/capture-sessions','POST',{assignmentId:id,captureType:event},signal),event),
  complete:async(c:Challenge,photo:{dataBase64:string;deviceCapturedAtMs:number;gpsReadAtMs:number|null;latitude:number|null;longitude:number|null;accuracyMeters:number|null;mockSignal:'MOCKED'|'NOT_REPORTED_MOCKED'|'UNKNOWN'},signal?:AbortSignal)=>{
    const response=await call<{data:unknown}>(`/capture-sessions/${segment(c.id)}/complete`,'POST',{token:c.token,...photo},signal);
    const s=summary(response.data);if(s.id!==c.id||s.captureType!==c.captureType||s.status==='ISSUED')throw Error('Phản hồi Camera không hợp lệ. Tải lại trạng thái.');return s;
  }
};

import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {AppState,View,Text,StyleSheet} from 'react-native';
import {BrandButton} from '../../design/doclap/BrandButton';
import {BrandCard} from '../../design/doclap/BrandCard';
import {palette,spacing,typography} from '../../design/doclap/theme';
import {CameraView,useCameraPermissions} from 'expo-camera';
import * as Location from 'expo-location';
import * as ImageManipulator from 'expo-image-manipulator';
import {getAuthSnapshot,subscribeAuth} from '../../auth/session';
import {fieldApi} from '../field.api';
import type {WorkAssignment} from '../field.types';
import {businessToday,formatShift} from '../field.ui';
import {captureApi} from './api';
import {EVENTS,LABELS,eventState,imageFits,mockSignal,type Checklist,type CaptureType} from './model';
const time=(s:string)=>new Date(s).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const message=(e:unknown)=>e instanceof Error?e.message:'Không thực hiện được thao tác. Hãy tải lại.';
function Button({label,disabled=false,onPress}:{label:string;disabled?:boolean;onPress:()=>void}){return <BrandButton title={label} disabled={disabled} onPress={onPress} fullWidth variant="outline"/>;}
async function gps(){let timer:ReturnType<typeof setTimeout>|undefined;try{const p=await Location.requestForegroundPermissionsAsync();if(!p.granted)return null;return await Promise.race([Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High}),new Promise<null>(resolve=>{timer=setTimeout(()=>resolve(null),12000);})]);}catch{return null;}finally{clearTimeout(timer);}}
export function CaptureScreen({onBack}:{onBack:()=>void}){
 const {user,generation}=useSyncExternalStore(subscribeAuth,getAuthSnapshot,getAuthSnapshot);
 const [assignments,setAssignments]=useState<WorkAssignment[]>([]),[selected,setSelected]=useState(''),[data,setData]=useState<Checklist|null>(null),[event,setEvent]=useState<CaptureType|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[note,setNote]=useState(''),[error,setError]=useState('');
 const [permission,requestPermission]=useCameraPermissions();const camera=useRef<CameraView|null>(null);const lock=useRef(false);const alive=useRef(true);const activeRequest=useRef<AbortController|null>(null);
 const valid=()=>alive.current&&getAuthSnapshot().generation===generation&&AppState.currentState==='active';
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;activeRequest.current?.abort();};},[]);
 useEffect(()=>{const c=new AbortController();const day=businessToday();fieldApi.assignments(day,day,user?.areaId??undefined,c.signal).then(rows=>{if(!c.signal.aborted&&getAuthSnapshot().generation===generation)setAssignments(rows.filter(a=>a.userId===user?.id&&a.status==='SCHEDULED'&&a.businessDate.slice(0,10)===day));}).catch(e=>{if(!c.signal.aborted)setError(message(e));});return()=>c.abort();},[generation,user?.id,user?.areaId]);
 async function refresh(id=selected){if(!id||lock.current)return;lock.current=true;setBusy(true);setData(null);setError('');const c=new AbortController();activeRequest.current=c;try{const value=await captureApi.list(id,c.signal);if(valid())setData(value);}catch(e){if(valid())setError(message(e));}finally{if(activeRequest.current===c)activeRequest.current=null;lock.current=false;if(alive.current)setBusy(false);}}
 async function shoot(){if(lock.current||!ready||!event||!selected||!camera.current||!permission?.granted||!valid())return;lock.current=true;setBusy(true);setError('');setNote('');const c=new AbortController();activeRequest.current=c;const chosen=event;const id=selected;
  try {const fix=await gps();if(!valid()||c.signal.aborted||!camera.current)throw Error('Đã rời màn hình Camera.');
   if(!fix){throw Error('Chưa lấy được GPS. Kiểm tra quyền vị trí và thử lại.');}
   const session=await captureApi.issue(id,chosen,c.signal);if(!valid()||c.signal.aborted||!camera.current)throw Error('Phiên đã cấp nhưng chưa chụp. Tải lại sau khi hết hạn.');
   const shutter=Date.now();const image=await camera.current.takePictureAsync({quality:.8,skipProcessing:false});if(!image?.uri)throw Error('Không chụp được ảnh.');
   const resize=(width:number,compress:number)=>ImageManipulator.manipulateAsync(image.uri,image.width>width?[{resize:{width}}]:[],{compress,format:ImageManipulator.SaveFormat.JPEG,base64:true});
   let file=await resize(1200,.7);if(!imageFits(file.base64))file=await resize(800,.55);if(!imageFits(file.base64))throw Error('Ảnh vượt giới hạn 512 KiB.');
   if(!valid()||c.signal.aborted)throw Error('Đã rời phiên chụp; không tải ảnh lên.');
   const result=await captureApi.complete(session,{dataBase64:file.base64,deviceCapturedAtMs:shutter,gpsReadAtMs:fix.timestamp,latitude:fix.coords.latitude,longitude:fix.coords.longitude,accuracyMeters:fix.coords.accuracy,mockSignal:mockSignal(fix.mocked)},c.signal);
   if(valid())setNote(`${LABELS[chosen]}: ${result.status==='PASS_CHECKS'?'Đã qua kiểm tra':result.status==='PENDING_REVIEW'?'Chờ xác minh':'Bị từ chối'}${result.reasons.length?' · '+result.reasons.join(', '):''}`);
  }catch(e){if(valid())setError(message(e)+' Hãy tải lại danh sách trước khi thử lại.');}
  finally{if(activeRequest.current===c)activeRequest.current=null;lock.current=false;if(alive.current){setEvent(null);setReady(false);setData(null);setBusy(false);}}
 }
 if(!user||user.role!=='STAFF'||!['SALES','STORE'].includes(user.workKind??''))return <View style={styles.page}><Text>Chỉ nhân viên bán hàng/cửa hàng được chụp theo ca.</Text><Button label="Quay lại" onPress={onBack}/></View>;
 return <View style={styles.page}>
  <Text style={styles.title}>Camera xác thực theo ca</Text><Text>Ảnh được gửi trực tiếp tới máy chủ. GPS chỉ lấy khi bạn bấm chụp, không theo dõi nền. Không dùng ảnh thư viện.</Text>
  <Button label="Về Camera minh chứng" disabled={busy} onPress={onBack}/>
  {assignments.length===0?<Text>Chưa tìm thấy ca chính thức của bạn hôm nay.</Text>:assignments.map(a=><Button key={a.id} label={`${selected===a.id?'✓ ':''}${a.branch?.name??'Điểm bán'} · ${formatShift(a.shift)}`} disabled={busy||event!==null} onPress={()=>{setSelected(a.id);setNote('');void refresh(a.id);}}/>)}
  {selected?<Button label="Tải lại trạng thái từ Server" disabled={busy||event!==null} onPress={()=>void refresh()}/>:null}
  {data?<Text>Thời gian Server: {time(data.serverTime)} · phiên bản ca {data.assignmentVersion}</Text>:null}
  {!event&&data?EVENTS.map(e=>{const state=eventState(data,e);const w=data.windows.find(x=>x.captureType===e);return <BrandCard key={e} style={styles.card}><Text style={styles.heading}>{LABELS[e]}</Text><Text>{state.label}</Text>{w?<Text>{time(w.opensAt)} – {time(w.closesAt)}</Text>:null}<Button label="Mở Camera" disabled={busy||!state.enabled} onPress={()=>{setEvent(e);setReady(false);setError('');}}/></BrandCard>;}):null}
  {event?<BrandCard style={styles.card}><Text style={styles.heading}>{LABELS[event]}</Text>{permission?.granted?<><CameraView ref={camera} facing="back" style={styles.camera} onCameraReady={()=>setReady(true)}/><Button label={busy?'Đang lấy GPS/chụp/gửi…':'Chụp và gửi xác thực'} disabled={busy||!ready} onPress={()=>void shoot()}/></>:<Button label="Cấp quyền Camera" disabled={busy} onPress={()=>{void requestPermission().catch(()=>setError('Không cấp được quyền Camera.'));}}/>}<Button label="Hủy" disabled={busy} onPress={()=>{setEvent(null);setReady(false);}}/></BrandCard>:null}
  {busy?<Text>Đang xử lý, không gửi lại thao tác.</Text>:null}{note?<Text accessibilityLiveRegion="polite">{note}</Text>:null}{error?<Text accessibilityRole="alert" style={styles.error}>{error}</Text>:null}
  <Text>PASS_CHECKS là kết quả kiểm tra của máy chủ, không phải chứng thực phần cứng chống giả mạo tuyệt đối. Nếu không có mạng, không thể cấp phiên xác thực.</Text>
 </View>;
}
const styles=StyleSheet.create({page:{gap:spacing.sm},title:{fontWeight:'800',fontSize:typography.section,color:palette.burgundy},heading:{fontWeight:'700',color:palette.burgundy},card:{gap:spacing.xs},camera:{height:300,width:'100%'},error:{color:palette.danger}});

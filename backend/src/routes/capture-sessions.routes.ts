import { Router, type Response } from 'express';
import { randomBytes } from 'node:crypto';
import type { Prisma, PrismaClient } from '../generated/prisma/client';
import { isChainManager, isSalesStaff } from '../services/workforce-policy';
import { vietnamBusinessDay, type OperationalActor } from '../services/operational-access.service';
import { CAPTURE_TYPES, CAPTURE_LIMITS, evaluateCapture } from '../services/capture-verification-policy';
import { CaptureError, reject, uuid, issueInput, completeInput, reviewInput, hash, matchesToken } from '../services/capture-session-input';

type Tx = Prisma.TransactionClient;
const summary = {id:true, assignmentId:true, assignmentVersion:true, userId:true, branchId:true, captureType:true, issuedAt:true, expiresAt:true, receivedAt:true, status:true, reasons:true, distanceMeters:true, sha256:true, review:{select:{decision:true,reason:true,reviewerId:true,createdAt:true}}} as const;
function canRead(actor: OperationalActor, row: {userId:string;branch:{id:string;areaId:string|null}}): boolean {
    if (actor.role === 'STAFF') return isSalesStaff(actor) && row.userId === actor.id && (actor.workKind === 'STORE' ? actor.branchId === row.branch.id : !!actor.areaId && actor.areaId === row.branch.areaId);
    return isChainManager(actor) || (actor.role === 'BRANCH_MANAGER' && actor.workKind === 'SALES' && !!actor.areaId && actor.areaId === row.branch.areaId);
}
async function lockAssignment(tx: Tx, id: string) {
    await tx.$queryRaw`SELECT id FROM shift_assignments WHERE id=${id}::uuid FOR UPDATE`;
    const a = await tx.shiftAssignment.findUnique({where:{id},include:{branch:{include:{captureFence:true}},user:{select:{id:true,role:true,workKind:true,areaId:true,branchId:true,isActive:true}}}});
    if (!a) return reject(404,'NOT_FOUND');
    return a;
}
async function activeAssignment(tx: Tx, id: string, actor: OperationalActor) {
    const a = await lockAssignment(tx,id);
    if (a.userId !== actor.id || !a.user.isActive || !isSalesStaff(a.user) || !canRead(a.user,a) || !a.branch.isActive || a.status !== 'SCHEDULED' || a.businessDate.getTime() !== vietnamBusinessDay().getTime()) return reject(403,'ASSIGNMENT_NOT_ELIGIBLE');
    // Lock slot during issuance/completion; never accept a DRAFT or cancelled shift.
    await tx.$queryRaw`SELECT id FROM schedule_slots WHERE branch_id=${a.branchId}::uuid AND business_date=${a.businessDate}::date AND shift::text=${a.shift} FOR SHARE`;
    const slot = await tx.scheduleSlot.findFirst({where:{branchId:a.branchId,businessDate:a.businessDate,shift:a.shift,status:'PUBLISHED'}});
    if (!slot || !slot.publishedAt) return reject(403,'SLOT_NOT_PUBLISHED');
    return a;
}
async function eventWindow(tx:Tx,a:{id:string;version:number},captureType:string, now:Date) {
    const w=await tx.captureWindow.findFirst({where:{assignmentId:a.id,assignmentVersion:a.version,captureType}});
    if (!w || now < w.opensAt || now >= w.closesAt) return reject(409,'CAPTURE_WINDOW_CLOSED_OR_NOT_CONFIGURED');
    return w;
}
async function checkPrevious(tx:Tx,a:{id:string;version:number},type:string) {
    const index=CAPTURE_TYPES.findIndex(x=>x===type);
    const previous=CAPTURE_TYPES.slice(0,index);
    const configured=await tx.captureWindow.findMany({where:{assignmentId:a.id,assignmentVersion:a.version,captureType:{in:previous}},select:{captureType:true}});
    const accepted=await tx.captureSession.findMany({where:{assignmentId:a.id,assignmentVersion:a.version,captureType:{in:previous},OR:[{status:'PASS_CHECKS'},{status:'PENDING_REVIEW',review:{is:{decision:'ACCEPTED'}}}]},select:{captureType:true}});
    if (configured.some(w=>!accepted.some(s=>s.captureType===w.captureType))) return reject(409,'PREVIOUS_CAPTURE_REQUIRED');
}
export function createCaptureSessionsRouter(db: PrismaClient) {
    const router=Router();
    const actor=(res:Response)=>res.locals.authUser as OperationalActor;
    const failure=(res:Response,error:unknown)=>{
        if (error instanceof CaptureError) {res.status(error.status).json({error:error.code});return;}
        const code=error && typeof error==='object' && 'code' in error ? error.code : null;
        // Race/duplicate or serialization conflict: client reloads state. Never log photo/token.
        res.status(code==='P2002'||code==='P2034'?409:503).json({error:code==='P2002'||code==='P2034'?'CAPTURE_CONFLICT_RELOAD':'CAPTURE_UNAVAILABLE'});
    };
    router.use((_req,res,next)=>{res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff'); if(process.env.WAVEHOUSE_CAPTURE_V21!=='1'){res.status(404).json({error:'CAPTURE_DISABLED'});return;}next();});
    router.get('/',async(req,res)=>{try{
        const assignmentId=uuid(req.query.assignmentId);
        const a=await db.shiftAssignment.findUnique({where:{id:assignmentId},include:{branch:{select:{id:true,areaId:true}}}});
        if(!a || !canRead(actor(res),a)) return reject(404,'NOT_FOUND');
        const [windows,items]=await Promise.all([
            db.captureWindow.findMany({where:{assignmentId,assignmentVersion:a.version},select:{captureType:true,opensAt:true,closesAt:true}}),
            db.captureSession.findMany({where:{assignmentId,assignmentVersion:a.version,userId:a.userId,branchId:a.branchId},select:summary,orderBy:{issuedAt:'desc'},take:180})
        ]);
        res.json({assignmentId,assignmentVersion:a.version,serverTime:new Date().toISOString(),windows,items});
    }catch(e){failure(res,e);}});
    router.post('/',async(req,res)=>{try{
        const input=issueInput(req.body); const owner=actor(res);
        const data=await db.$transaction(async tx=>{
            const a=await activeAssignment(tx,input.assignmentId,owner);
            const now=new Date(), w=await eventWindow(tx,a,input.captureType,now);
            const fence=a.branch.captureFence;
            if(!fence) return reject(409,'GEOFENCE_NOT_CONFIGURED');
            await checkPrevious(tx,a,input.captureType);
            const prior=await tx.captureSession.findFirst({where:{assignmentId:a.id,assignmentVersion:a.version,captureType:input.captureType,OR:[{status:{in:['PASS_CHECKS','PENDING_REVIEW']}},{status:'ISSUED',expiresAt:{gt:now}}]},select:{id:true}});
            if(prior) return reject(409,'CAPTURE_ALREADY_EXISTS_OR_ACTIVE');
            const n=await tx.captureSession.count({where:{userId:owner.id,issuedAt:{gte:new Date(now.getTime()-3600000)}}});
            if(n>=18) return reject(429,'CAPTURE_RATE_LIMIT');
            const attempts=await tx.captureSession.count({where:{assignmentId:a.id,assignmentVersion:a.version,captureType:input.captureType}});
            if(attempts>=5) return reject(429,'CAPTURE_ATTEMPT_LIMIT');
            const token=randomBytes(32).toString('base64url');
            const expiresAt=new Date(Math.min(now.getTime()+CAPTURE_LIMITS.ttlMs,w.closesAt.getTime()));
            const session=await tx.captureSession.create({data:{assignmentId:a.id,assignmentVersion:a.version,userId:a.userId,branchId:a.branchId,captureType:input.captureType,tokenHash:hash(token),issuedAt:now,expiresAt,fenceFacts:{latitude:fence.latitude,longitude:fence.longitude,radiusMeters:fence.radiusMeters}},select:{id:true,issuedAt:true,expiresAt:true,captureType:true}});
            return {...session,token};
        },{isolationLevel:'Serializable'});
        res.status(201).json({data});
    }catch(e){failure(res,e);}});
    router.post('/:id/complete',async(req,res)=>{try{
        const id=uuid(req.params.id), owner=actor(res), input=completeInput(req.body);
        const data=await db.$transaction(async tx=>{
            const stub=await tx.captureSession.findUnique({where:{id},select:{assignmentId:true,userId:true}});
            if(!stub || stub.userId!==owner.id) return reject(404,'NOT_FOUND');
            const a=await activeAssignment(tx,stub.assignmentId,owner);
            const s=await tx.captureSession.findUnique({where:{id},select:{id:true,assignmentVersion:true,branchId:true,captureType:true,tokenHash:true,status:true,issuedAt:true,expiresAt:true,fenceFacts:true}});
            if(!s || !matchesToken(input.token,s.tokenHash)) return reject(404,'NOT_FOUND');
            if(s.status!=='ISSUED') return reject(409,'CHALLENGE_ALREADY_USED');
            if(s.assignmentVersion!==a.version || s.branchId!==a.branchId) return reject(409,'ASSIGNMENT_CHANGED');
            const now=new Date(); await eventWindow(tx,a,s.captureType,now); await checkPrevious(tx,a,s.captureType);
            const fence=a.branch.captureFence;
            const snapshot=s.fenceFacts as {latitude:number;longitude:number;radiusMeters:number};
            if(!fence || fence.latitude!==snapshot.latitude || fence.longitude!==snapshot.longitude || fence.radiusMeters!==snapshot.radiusMeters) return reject(409,'GEOFENCE_CHANGED');
            const result=evaluateCapture({issuedAtMs:s.issuedAt.getTime(),expiresAtMs:s.expiresAt.getTime(),receivedAtMs:now.getTime(),used:false,deviceCapturedAtMs:input.deviceCapturedAtMs,gpsReadAtMs:input.gpsReadAtMs,location:input.location,geofence:snapshot,mockSignal:input.mockSignal});
            const duplicate=await tx.captureSession.findUnique({where:{sha256:input.sha256},select:{id:true}});
            const rejected=result.decision==='REJECTED'||!!duplicate;
            return tx.captureSession.update({where:{id,status:'ISSUED'},data:{status:rejected?'REJECTED':result.decision,receivedAt:now,reasons:duplicate?['DUPLICATE_IMAGE']:result.reasons,distanceMeters:result.distanceMeters,deviceFacts:{deviceCapturedAtMs:input.deviceCapturedAtMs,gpsReadAtMs:input.gpsReadAtMs,location:input.location,mockSignal:input.mockSignal},...(rejected?{}:{sha256:input.sha256,photoBytes:new Uint8Array(input.photo)})},select:summary});
        },{isolationLevel:'Serializable'});
        res.json({data});
    }catch(e){failure(res,e);}});
    router.get('/:id/image',async(req,res)=>{try{
        const row=await db.captureSession.findUnique({where:{id:uuid(req.params.id)},select:{userId:true,branch:{select:{id:true,areaId:true}},photoBytes:true,sha256:true}});
        if(!row||!canRead(actor(res),row)||!row.photoBytes) return reject(404,'NOT_FOUND');
        const bytes=Buffer.from(row.photoBytes); if(hash(bytes)!==row.sha256) return reject(409,'IMAGE_INTEGRITY_FAILED');
        res.setHeader('Content-Type','image/jpeg');res.setHeader('Content-Security-Policy',"default-src 'none'");res.send(bytes);
    }catch(e){failure(res,e);}});
    router.post('/:id/review',async(req,res)=>{try{
        const id=uuid(req.params.id), reviewer=actor(res), input=reviewInput(req.body);
        if(reviewer.role==='STAFF') return reject(403,'FORBIDDEN');
        const data=await db.$transaction(async tx=>{
            const s=await tx.captureSession.findUnique({where:{id},select:{assignmentId:true,userId:true,branch:{select:{id:true,areaId:true}},status:true,review:{select:{sessionId:true}}}});
            if(!s||!canRead(reviewer,s)||s.userId===reviewer.id) return reject(404,'NOT_FOUND');
            if(s.status!=='PENDING_REVIEW'||s.review) return reject(409,'NOT_PENDING_REVIEW');
            return tx.captureReview.create({data:{sessionId:id,reviewerId:reviewer.id,...input}});
        },{isolationLevel:'Serializable'});res.status(201).json({data});
    }catch(e){failure(res,e);}});
    return router;
}

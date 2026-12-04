import { randomUUID } from 'node:crypto';
import type { Router, Response } from 'express';
import type { PrismaClient, Prisma } from '../generated/prisma/client';
import { isChainManager, positionOf } from '../services/workforce-policy';
import { canStaffSite, isOperationsStaff, readTasks } from '../services/schedule-publication-policy';
import { amendmentReason, mayAmendPublished, mayReplaceAtSite } from '../services/schedule-amendment-policy';
import { onlyKeys, prismaErrorCode, readBody, UUID_RE } from '../utils/admin-api';

type Db = PrismaClient | Prisma.TransactionClient;
const uuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v);
async function actorOf(db: Db, res: Response) {
    const id = (res.locals.authUser as {id?: string} | undefined)?.id;
    return id ? db.user.findUnique({ where: { id }, select: { id: true, role: true, workKind: true, areaId: true, branchId: true, isActive: true, area: { select: { isActive: true } } } }) : null;
}
class AmendmentError extends Error {
    constructor(message: string, readonly status = 409) { super(message); }
}
function check(condition: unknown, message: string, status = 409): asserts condition {
    if (!condition) throw new AmendmentError(message, status);
}
function failure(res: Response, error: unknown) {
    if (error instanceof AmendmentError) return void res.status(error.status).json({ error: error.message });
    if (['P2002','P2003','P2034'].includes(prismaErrorCode(error) ?? '')) return void res.status(409).json({ error: 'Lịch vừa thay đổi. Tải lại trước khi thử lại.' });
    res.status(503).json({ error: 'Không thể xác nhận điều chỉnh lịch. Hãy đối chiếu trước khi gửi lại.' });
}
const txOptions = { isolationLevel: 'Serializable', timeout: 15000 } as const;

export function registerScheduleAmendments(router: Router, prisma: PrismaClient) {
    // Atomic replacement at the same published slot. Never alter the old employee ID.
    router.post('/assignments/:id/amend', async (req, res) => {
        const body = readBody(req.body);
        const reason = amendmentReason(body?.reason);
        if (!uuid(req.params.id) || !body || !onlyKeys(body,['expectedVersion','replacementUserId','reason']) || !uuid(body.replacementUserId) || !Number.isSafeInteger(body.expectedVersion) || !reason)
            return void res.status(400).json({ error: 'Chọn người thay ca, phiên bản lịch và lý do từ 8 đến 500 ký tự.' });
        const assignmentId = req.params.id, replacementUserId = body.replacementUserId;
        try {
            const data = await prisma.$transaction(async tx => {
                const actor = await actorOf(tx,res);
                check(actor?.isActive && (isChainManager(actor) || (positionOf(actor)==='AREA_MANAGER' && actor.area?.isActive)), 'Không có quyền điều chỉnh lịch.',403);
                const old = await tx.shiftAssignment.findUnique({ where: {id:assignmentId}, include: {branch:{include:{area:true}}} });
                check(old,'Không tìm thấy phân công.',404);
                check(isChainManager(actor)||actor.areaId===old.branch.areaId,'Ngoài khu vực quản lý.',403);
                check(mayAmendPublished(old.status,old.businessDate,old.version,body.expectedVersion),'Chỉ thay người cho lịch chính thức ngày tương lai, đúng phiên bản.');
                check(replacementUserId!==old.userId,'Chọn nhân viên khác.');
                check(old.branch.isActive && old.branch.area?.isActive,'Điểm bán hoặc khu vực không hoạt động.');
                const slotKey={branchId:old.branchId,businessDate:old.businessDate,shift:old.shift};
                const employeeKey={userId:replacementUserId,businessDate:old.businessDate,shift:old.shift};
                const [plan, staff, available, existing, operation, count, report, stock] = await Promise.all([
                    tx.scheduleSlot.findUnique({where:{branchId_businessDate_shift:slotKey}}),
                    tx.user.findUnique({where:{id:replacementUserId},select:{role:true,workKind:true,areaId:true,branchId:true,isActive:true}}),
                    tx.staffAvailability.findUnique({where:{userId_businessDate_shift:employeeKey}}),
                    tx.shiftAssignment.findUnique({where:{userId_businessDate_shift:employeeKey}}),
                    tx.operationShift.findUnique({where:{userId_businessDate_shift:employeeKey}}),
                    tx.shiftAssignment.count({where:{...slotKey,status:'SCHEDULED'}}),
                    tx.salesReport.count({where:slotKey}),
                    tx.shiftStockCount.count({where:slotKey}),
                ]);
                check(plan?.status==='PUBLISHED','Ca cũ chưa thuộc kế hoạch đã công bố; cần xử lý riêng.');
                check(staff?.isActive && canStaffSite(staff,old.branch) && available?.available,'Nhân viên thay thế không rảnh hoặc sai phạm vi.');
                check(!existing && (!operation || operation.status==='CANCELLED'),'Nhân viên thay thế đã có lịch hoặc lịch cũ cần xử lý.');
                check(mayReplaceAtSite(old.branch.siteKind,count,report>0||stock>0),'Ca đã có chứng từ hoặc số lượng nhân sự không hợp lệ. Không điều chỉnh tự động.');
                check(mayAmendPublished(old.status,old.businessDate,old.version,body.expectedVersion),'Đã qua thời hạn điều chỉnh.');
                const changed=await tx.shiftAssignment.updateMany({where:{id:old.id,version:old.version,status:'SCHEDULED'},data:{status:'CANCELLED',version:{increment:1},assignedById:actor.id}});
                check(changed.count===1,'Lịch vừa thay đổi.');
                const next=await tx.shiftAssignment.create({data:{...employeeKey,branchId:old.branchId,status:'SCHEDULED',assignedById:actor.id},select:{id:true}});
                const amendmentId=randomUUID();
                await tx.scheduleChangeLog.createMany({data:[{assignmentId:old.id,actorId:actor.id,action:'CANCELLED',previousBranchId:old.branchId,reason,amendmentId},{assignmentId:next.id,actorId:actor.id,action:'CREATED',nextBranchId:old.branchId,reason,amendmentId}]});
                return {amendmentId,previousAssignmentId:old.id,assignmentId:next.id};
            },txOptions);
            res.json({data});
        } catch(error){failure(res,error);}
    });
    // Operations: update tasks or replace with a free worker, without changing warehouse or courier grants.
    router.post('/operations/assignments/:id/amend',async(req,res)=>{
        const body=readBody(req.body), reason=amendmentReason(body?.reason), tasks=readTasks(body?.tasks);
        if(!uuid(req.params.id)||!body||!onlyKeys(body,['expectedVersion','replacementUserId','reason','tasks'])||!Number.isSafeInteger(body.expectedVersion)||!reason||!tasks||(body.replacementUserId!==undefined&&!uuid(body.replacementUserId)))
            return void res.status(400).json({error:'Dữ liệu điều chỉnh ca vận hành không hợp lệ.'});
        const id=req.params.id, requested=body.replacementUserId as string|undefined;
        try {
            const data=await prisma.$transaction(async tx=>{
                const actor=await actorOf(tx,res);
                check(actor?.isActive&&isChainManager(actor),'Không có quyền điều chỉnh lịch vận hành.',403);
                const old=await tx.operationShift.findUnique({where:{id}});
                check(old,'Không tìm thấy ca.',404);
                check(mayAmendPublished(old.status,old.businessDate,old.version,body.expectedVersion),'Chỉ điều chỉnh lịch chính thức ngày tương lai, đúng phiên bản.');
                const replacement=requested??old.userId;
                const key={userId:replacement,businessDate:old.businessDate,shift:old.shift};
                const [staff,available,sale,existing,trips]=await Promise.all([
                    tx.user.findUnique({where:{id:replacement},select:{role:true,workKind:true,isActive:true}}),
                    tx.staffAvailability.findUnique({where:{userId_businessDate_shift:key}}),
                    tx.shiftAssignment.findUnique({where:{userId_businessDate_shift:key}}),
                    tx.operationShift.findUnique({where:{userId_businessDate_shift:key}}),
                    tx.deliveryTrip.count({where:{businessDate:old.businessDate,courierId:{in:[old.userId,replacement]}}}),
                ]);
                check(staff?.isActive&&isOperationsStaff(staff)&&available?.available&&(!sale||sale.status==='CANCELLED'),'Nhân viên không đủ điều kiện hoặc trùng lịch bán hàng.');
                check(!trips,'Đã có chuyến giao liên quan trong ngày. Cần xử lý điều phối riêng trước khi sửa lịch.');
                check(replacement===old.userId||!existing,'Nhân viên thay thế đã có ca hoặc lịch cũ cần xử lý.');
                check(replacement!==old.userId||old.tasks.slice().sort().join(',')!==tasks.slice().sort().join(','),'Chưa có thay đổi nhiệm vụ.');
                check(mayAmendPublished(old.status,old.businessDate,old.version,body.expectedVersion),'Đã qua thời hạn điều chỉnh.');
                const replacing=replacement!==old.userId;
                const changed=await tx.operationShift.updateMany({where:{id,version:old.version,status:'SCHEDULED'},data:{...(replacing?{status:'CANCELLED'}:{tasks}),version:{increment:1},assignedById:actor.id}});
                check(changed.count===1,'Lịch vừa thay đổi.');
                const amendmentId=randomUUID();
                await tx.operationShiftChange.create({data:{operationShiftId:id,actorId:actor.id,action:replacing?'CANCELLED':'UPDATED',previousTasks:old.tasks,nextTasks:replacing?[]:tasks,reason,amendmentId}});
                if(!replacing)return {amendmentId,assignmentId:id};
                const next=await tx.operationShift.create({data:{...key,tasks,status:'SCHEDULED',assignedById:actor.id},select:{id:true}});
                await tx.operationShiftChange.create({data:{operationShiftId:next.id,actorId:actor.id,action:'CREATED',previousTasks:[],nextTasks:tasks,reason,amendmentId}});
                return {amendmentId,assignmentId:next.id,previousAssignmentId:id};
            },txOptions);
            res.json({data});
        }catch(error){failure(res,error);}
    });
}

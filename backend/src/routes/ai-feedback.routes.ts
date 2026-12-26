import { Router, type Response } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { vietnamBusinessDay } from '../services/operational-access.service';
import { decisionInput, outcomeInput, feedbackUuid, feedbackDate, FeedbackInputError } from '../services/ai-feedback-input';
export function createAiFeedbackRouter(db:PrismaClient) {
    const router=Router();
    router.use((_req,res,next)=>{
        res.setHeader('Cache-Control','private, no-store');
        if(process.env.WAVEHOUSE_AI_FEEDBACK!=='1'){res.status(404).json({error:'AI_FEEDBACK_DISABLED'});return;}
        next();
    });
    const error=(res:Response,e:unknown)=>{
        if(e instanceof FeedbackInputError){res.status(400).json({error:e.message});return;}
        const code=e&&typeof e==='object'&&'code' in e?e.code:null;
        res.status(code==='P2002'||code==='P2034'?409:503).json({error:code==='P2002'||code==='P2034'?'FEEDBACK_CONFLICT_RELOAD':'FEEDBACK_UNAVAILABLE'});
    };
    router.get('/',async(req,res)=>{try{
        if(Object.keys(req.query).length!==2) throw new FeedbackInputError('INVALID_QUERY');
        const branchId=feedbackUuid(req.query.branchId),businessDate=feedbackDate(req.query.businessDate);
        const items=await db.aiPlanFeedback.findMany({where:{branchId,businessDate},orderBy:{shift:'asc'}});
        res.json({items,serverDay:vietnamBusinessDay().toISOString().slice(0,10)});
    }catch(e){error(res,e);}});
    router.post('/',async(req,res)=>{try{
        const input=decisionInput(req.body,vietnamBusinessDay());
        const branches=await db.branch.findMany({where:{id:{in:[input.branchId,input.sourceBranchId]},isActive:true},select:{id:true}});
        if(branches.length!==2) throw new FeedbackInputError('BRANCH_NOT_ACTIVE');
        const ingredients=await db.ingredient.findMany({where:{id:{in:input.snapshot.rows.map(r=>r.ingredientId)},isActive:true},select:{id:true,unit:true,name:true}});
        const byId=new Map(ingredients.map(r=>[r.id,r]));
        if(input.snapshot.rows.some(r=>byId.get(r.ingredientId)?.unit!==r.unit)) throw new FeedbackInputError('INGREDIENT_MISMATCH');
        const snapshot={...input.snapshot,rows:input.snapshot.rows.map(r=>({...r,name:byId.get(r.ingredientId)!.name}))};
        const item=await db.aiPlanFeedback.create({data:{...input,snapshot,createdById:res.locals.authUser.id}});
        res.status(201).json({item});
    }catch(e){error(res,e);}});
    router.post('/:id/outcome',async(req,res)=>{try{
        const id=feedbackUuid(req.params.id);
        const row=await db.aiPlanFeedback.findUnique({where:{id}});
        if(!row){res.status(404).json({error:'FEEDBACK_NOT_FOUND'});return;}
        if(row.outcomeAt||row.businessDate>=vietnamBusinessDay()){res.status(409).json({error:'OUTCOME_ALREADY_SAVED_OR_DAY_NOT_FINISHED'});return;}
        const snapshot=row.snapshot as unknown as {rows:{ingredientId:string;unit:string;forecast:string}[]};
        const outcome=outcomeInput(req.body,snapshot.rows);
        const result=await db.aiPlanFeedback.updateMany({where:{id,outcomeAt:null},data:{outcome,outcomeAt:new Date(),outcomeById:res.locals.authUser.id}});
        if(result.count!==1){res.status(409).json({error:'FEEDBACK_CONFLICT_RELOAD'});return;}
        res.json({id});
    }catch(e){error(res,e);}});
    return router;
}

import { AuthGate } from '../../auth/AuthGate.tsx';
import { ReconciliationScreen } from '../../field/ApprovalScreen.tsx';
export default function Route(){return <AuthGate><ReconciliationScreen/></AuthGate>;}
